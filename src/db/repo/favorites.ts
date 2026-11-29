import { asc, eq, isNull } from 'drizzle-orm';
import { favorites, type Favorite } from '../schema';
import type { AppDb } from '../types';
import { nowIso } from '../now';
import { newId } from '../../lib/ids';
import { validate, type EntryInput } from './entries';

export type { Favorite };

export type FavoriteInput = Omit<EntryInput, 'occurredAt'> & { label: string };

function check(p: Partial<FavoriteInput>): void {
  validate(p);
  if (p.label !== undefined && !p.label.trim()) throw new Error('label required');
}

const clean = (p: Partial<FavoriteInput>) => ({
  ...p,
  ...(p.label !== undefined && { label: p.label.trim() }),
  ...(p.note !== undefined && { note: p.note || null }),
});

export function createFavorite(db: AppDb, userId: string, input: FavoriteInput): Favorite {
  check(input);
  const now = nowIso();
  return db.insert(favorites)
    .values({ note: null, ...clean(input), id: newId(), userId, createdAt: now, updatedAt: now, dirty: 1 } as typeof favorites.$inferInsert)
    .returning().get();
}

export function listFavorites(db: AppDb): Favorite[] {
  return db.select().from(favorites).where(isNull(favorites.deletedAt))
    .orderBy(asc(favorites.sortOrder), asc(favorites.createdAt)).all();
}

export function updateFavorite(db: AppDb, id: string, patch: Partial<FavoriteInput>): Favorite {
  check(patch);
  const row = db.update(favorites).set({ ...clean(patch), updatedAt: nowIso(), dirty: 1 })
    .where(eq(favorites.id, id)).returning().get();
  if (!row) throw new Error(`favorite ${id} not found`);
  return row;
}

export function softDeleteFavorite(db: AppDb, id: string): void {
  const now = nowIso();
  db.update(favorites).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(eq(favorites.id, id)).run();
}

/** Pre-fill for the Add sheet: same money fields, logged at `now`. */
export function entryFromFavorite(f: Favorite, now: Date): EntryInput {
  return { type: f.type, amountRupees: f.amountRupees, categoryId: f.categoryId, paymentModeId: f.paymentModeId, note: f.note, occurredAt: now };
}
