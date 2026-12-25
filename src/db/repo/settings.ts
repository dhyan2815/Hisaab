import { eq } from 'drizzle-orm';
import { settings, type Settings } from '../schema';
import type { AppDb } from '../types';
import { nowIso } from '../now';
import { presetId } from '../../lib/ids';
import { hideNoteJson } from '../../domain/notes';

export type { Settings };
export type SettingsPatch = Partial<Omit<Settings, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'dirty'>>;

const EPOCH = new Date(0).toISOString(); // a pulled server row always wins LWW over a fresh default

/** The user's single settings row; created with defaults (schema defaults) on first read. */
export function getSettings(db: AppDb, userId: string): Settings {
  const id = presetId(userId, 'settings');
  const row = db.select().from(settings).where(eq(settings.id, id)).get();
  if (row) return row;
  db.insert(settings).values({ id, userId, createdAt: EPOCH, updatedAt: EPOCH, dirty: 1 }).onConflictDoNothing().run();
  return db.select().from(settings).where(eq(settings.id, id)).get()!;
}

/**
 * The server's settings row from sign-in (a returning, onboarded account): stored as is, clean and with the
 * server's updatedAt, so the next sync neither pushes defaults over it nor re-pulls a different copy.
 */
export function restoreSettings(db: AppDb, userId: string, row: Record<string, unknown>): void {
  const values = { ...row, id: presetId(userId, 'settings'), userId, dirty: 0 } as typeof settings.$inferInsert;
  db.insert(settings).values(values).onConflictDoUpdate({ target: settings.id, set: values }).run();
}

function check(p: SettingsPatch): void {
  if (p.reminderTime !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.reminderTime)) throw new Error('reminderTime must be HH:mm');
  if (p.openingBalanceRupees !== undefined && !Number.isInteger(p.openingBalanceRupees)) throw new Error('openingBalanceRupees must be integer');
  if (p.balanceStartDate != null && !/^\d{4}-\d{2}-\d{2}$/.test(p.balanceStartDate)) throw new Error('balanceStartDate must be YYYY-MM-DD');
  for (const k of ['cashOpeningRupees', 'onlineOpeningRupees'] as const) {
    if (p[k] != null && !Number.isInteger(p[k])) throw new Error(`${k} must be integer`);
  }
  for (const k of ['cashStartDate', 'onlineStartDate'] as const) {
    if (p[k] != null && !/^\d{4}-\d{2}-\d{2}$/.test(p[k]!)) throw new Error(`${k} must be YYYY-MM-DD`);
  }
}

export function updateSettings(db: AppDb, userId: string, patch: SettingsPatch): Settings {
  check(patch);
  const { id } = getSettings(db, userId);
  return db.update(settings).set({ ...patch, updatedAt: nowIso(), dirty: 1 }).where(eq(settings.id, id)).returning().get();
}

/** Hides `note` from Recent in the Add sheet (entries keep it); synced with the settings row. */
export function hideRecentNote(db: AppDb, userId: string, note: string): Settings {
  return updateSettings(db, userId, { hiddenNotes: hideNoteJson(getSettings(db, userId).hiddenNotes, note, nowIso()) });
}
