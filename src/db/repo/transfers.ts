import { and, desc, eq, gte, isNull, lte } from 'drizzle-orm';
import { POTS, type Pot } from '../../domain/pots';
import { toISTDate } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { nowIso } from '../now';
import { transfers, type Transfer } from '../schema';
import type { AppDb } from '../types';
import { NOTE_MAX } from './entries';

export type { Transfer };

export type TransferInput = { fromPot: Pot; toPot: Pot; amountRupees: number; occurredAt: Date; note?: string | null };

function validate(p: Partial<TransferInput>): void {
  if (p.amountRupees !== undefined && !(Number.isInteger(p.amountRupees) && p.amountRupees > 0)) {
    throw new Error('amountRupees must be a positive integer');
  }
  for (const pot of [p.fromPot, p.toPot]) if (pot !== undefined && !POTS.includes(pot)) throw new Error('pot must be cash or online');
  if (p.note != null && p.note.length > NOTE_MAX) throw new Error(`note longer than ${NOTE_MAX}`);
}

function toRow(p: Partial<TransferInput>) {
  const { occurredAt, note, ...rest } = p;
  return {
    ...rest,
    ...(occurredAt && { occurredAt: occurredAt.toISOString(), occurredDate: toISTDate(occurredAt) }),
    ...(note !== undefined && { note: note || null }),
  };
}

export function createTransfer(db: AppDb, userId: string, input: TransferInput): Transfer {
  validate(input);
  if (input.fromPot === input.toPot) throw new Error('fromPot and toPot must differ');
  const now = nowIso();
  return db.insert(transfers)
    .values({ note: null, ...toRow(input), id: newId(), userId, createdAt: now, updatedAt: now, dirty: 1 } as typeof transfers.$inferInsert)
    .returning().get();
}

export function updateTransfer(db: AppDb, id: string, patch: Partial<TransferInput>): Transfer {
  validate(patch);
  const cur = db.select().from(transfers).where(eq(transfers.id, id)).get();
  if (!cur) throw new Error(`transfer ${id} not found`);
  if ((patch.fromPot ?? cur.fromPot) === (patch.toPot ?? cur.toPot)) throw new Error('fromPot and toPot must differ');
  return db.update(transfers).set({ ...toRow(patch), updatedAt: nowIso(), dirty: 1 }).where(eq(transfers.id, id)).returning().get();
}

export function softDeleteTransfer(db: AppDb, id: string): void {
  const now = nowIso();
  db.update(transfers).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(eq(transfers.id, id)).run();
}

export function restoreTransfer(db: AppDb, id: string): void {
  db.update(transfers).set({ deletedAt: null, updatedAt: nowIso(), dirty: 1 }).where(eq(transfers.id, id)).run();
}

export type TransferFilter = { from?: string; to?: string };

export const transferFilterWhere = (f: TransferFilter = {}) => and(
  isNull(transfers.deletedAt),
  f.from ? gte(transfers.occurredDate, f.from) : undefined,
  f.to ? lte(transfers.occurredDate, f.to) : undefined,
);

/** Non-deleted transfers, newest first. */
export function listTransfers(db: AppDb, f?: TransferFilter): Transfer[] {
  return db.select().from(transfers).where(transferFilterWhere(f)).orderBy(desc(transfers.occurredAt), desc(transfers.createdAt)).all();
}
