import { and, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import { entries, type Entry, type EntryType } from '../schema';
import type { AppDb } from '../types';
import { nowIso } from '../now';
import { newId } from '../../lib/ids';
import { toISTDate } from '../../lib/dates';

export type { Entry };

export const NOTE_MAX = 200;

export type EntryInput = {
  type: EntryType;
  amountRupees: number;
  occurredAt: Date;
  categoryId: string;
  paymentModeId: string;
  note?: string | null;
};

export type EntryFilter = {
  from?: string;
  to?: string;
  type?: EntryType;
  categoryIds?: string[];
  paymentModeIds?: string[];
  text?: string;
  minRupees?: number;
  maxRupees?: number;
};

export function validate(p: Partial<Omit<EntryInput, 'occurredAt'>>): void {
  if (p.amountRupees !== undefined && !(Number.isInteger(p.amountRupees) && p.amountRupees > 0)) {
    throw new Error('amountRupees must be a positive integer');
  }
  if (p.note != null && p.note.length > NOTE_MAX) throw new Error(`note longer than ${NOTE_MAX}`);
  if (p.type !== undefined && p.type !== 'expense' && p.type !== 'income') throw new Error('bad type');
}

function toRow(p: Partial<EntryInput>) {
  const { occurredAt, note, ...rest } = p;
  return {
    ...rest,
    ...(occurredAt && { occurredAt: occurredAt.toISOString(), occurredDate: toISTDate(occurredAt) }),
    ...(note !== undefined && { note: note || null }),
  };
}

export function getEntry(db: AppDb, id: string): Entry | undefined {
  return db.select().from(entries).where(eq(entries.id, id)).get();
}

export function createEntry(db: AppDb, userId: string, input: EntryInput): Entry {
  validate(input);
  const now = nowIso();
  const row = { note: null, ...toRow(input), id: newId(), userId, createdAt: now, updatedAt: now, dirty: 1 };
  return db.insert(entries).values(row as typeof entries.$inferInsert).returning().get();
}

export function updateEntry(db: AppDb, id: string, patch: Partial<EntryInput>): Entry {
  validate(patch);
  const row = db.update(entries).set({ ...toRow(patch), updatedAt: nowIso(), dirty: 1 })
    .where(eq(entries.id, id)).returning().get();
  if (!row) throw new Error(`entry ${id} not found`);
  return row;
}

export function softDeleteEntry(db: AppDb, id: string): void {
  const now = nowIso();
  db.update(entries).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(eq(entries.id, id)).run();
}

export function restoreEntry(db: AppDb, id: string): void {
  db.update(entries).set({ deletedAt: null, updatedAt: nowIso(), dirty: 1 }).where(eq(entries.id, id)).run();
}

export function entryFilterWhere(f: EntryFilter = {}) {
  return and(
    isNull(entries.deletedAt),
    f.from ? gte(entries.occurredDate, f.from) : undefined,
    f.to ? lte(entries.occurredDate, f.to) : undefined,
    f.type ? eq(entries.type, f.type) : undefined,
    f.categoryIds?.length ? inArray(entries.categoryId, f.categoryIds) : undefined,
    f.paymentModeIds?.length ? inArray(entries.paymentModeId, f.paymentModeIds) : undefined,
    // instr, not LIKE: user text containing % or _ must match literally.
    f.text ? sql`instr(lower(coalesce(${entries.note}, '')), lower(${f.text})) > 0` : undefined,
    f.minRupees != null ? gte(entries.amountRupees, f.minRupees) : undefined,
    f.maxRupees != null ? lte(entries.amountRupees, f.maxRupees) : undefined,
  );
}

/** Non-deleted entries, newest occurredAt first. */
export function listEntries(db: AppDb, filter?: EntryFilter, limit?: number): Entry[] {
  const q = db.select().from(entries).where(entryFilterWhere(filter))
    .orderBy(desc(entries.occurredAt), desc(entries.createdAt));
  return (limit ? q.limit(limit) : q).all();
}

/** The entry logged most recently (createdAt), for "Repeat last" and the default payment mode. */
export function lastEntry(db: AppDb): Entry | null {
  return db.select().from(entries).where(isNull(entries.deletedAt)).orderBy(desc(entries.createdAt)).limit(1).get() ?? null;
}

const total = sql<number>`sum(${entries.amountRupees})`;

/**
 * Totals per type and payment mode. Each row has the fields the balance maths reads from an entry, so it stands in
 * for all the entries it adds up. `occurredDate` is the newest one.
 */
export const entrySums = (db: AppDb, filter?: EntryFilter) =>
  db.select({
    type: entries.type, paymentModeId: entries.paymentModeId, amountRupees: total,
    occurredDate: sql<string>`max(${entries.occurredDate})`, count: sql<number>`count(*)`,
  }).from(entries).where(entryFilterWhere(filter)).groupBy(entries.type, entries.paymentModeId);

/** Totals per IST day and type, for the balance trend and the nudge rules. */
export const entryDaySums = (db: AppDb, filter?: EntryFilter) =>
  db.select({ type: entries.type, occurredDate: entries.occurredDate, amountRupees: total })
    .from(entries).where(entryFilterWhere(filter)).groupBy(entries.occurredDate, entries.type);
