import { and, asc, count, eq, isNotNull, isNull, max, ne } from 'drizzle-orm';
import { paymentModes, type PaymentMode } from '../schema';
import type { AppDb } from '../types';
import { nowIso } from '../now';
import { newId } from '../../lib/ids';
import { moveTo, reorder } from './order';
import { POTS, type Pot } from '../../domain/pots';

export type { PaymentMode };

export type PaymentModeInput = { name: string; icon: string; pot?: Pot | null };

export function listPaymentModes(db: AppDb, opts: { includeHidden?: boolean } = {}): PaymentMode[] {
  return db.select().from(paymentModes)
    .where(and(isNull(paymentModes.deletedAt), opts.includeHidden ? undefined : eq(paymentModes.hidden, 0)))
    .orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name))
    .all();
}

function clean(p: Partial<PaymentModeInput>) {
  if (p.name !== undefined && !p.name.trim()) throw new Error('name required');
  if (p.icon !== undefined && !p.icon) throw new Error('icon required');
  if (p.pot != null && !POTS.includes(p.pot)) throw new Error('pot must be cash or online');
  return { ...p, ...(p.name !== undefined && { name: p.name.trim() }) };
}

export function createPaymentMode(db: AppDb, userId: string, input: PaymentModeInput): PaymentMode {
  const row = clean(input);
  const last = db.select({ m: max(paymentModes.sortOrder) }).from(paymentModes).get();
  const now = nowIso();
  return db.insert(paymentModes).values({
    ...(row as PaymentModeInput), id: newId(), userId, createdAt: now, updatedAt: now, dirty: 1,
    sortOrder: (last?.m ?? -1) + 1, isPreset: 0, presetKey: null, hidden: 0, pot: row.pot ?? null,
  }).returning().get();
}

/** Rename drops presetKey so the typed name shows; the id never changes. */
export function updatePaymentMode(db: AppDb, id: string, patch: Partial<PaymentModeInput>): PaymentMode {
  const row = db.update(paymentModes)
    .set({ ...clean(patch), ...(patch.name !== undefined && { presetKey: null }), updatedAt: nowIso(), dirty: 1 })
    .where(eq(paymentModes.id, id)).returning().get();
  if (!row) throw new Error(`payment mode ${id} not found`);
  return row;
}

export function setPaymentModeHidden(db: AppDb, id: string, hidden: boolean): void {
  db.update(paymentModes).set({ hidden: hidden ? 1 : 0, updatedAt: nowIso(), dirty: 1 }).where(eq(paymentModes.id, id)).run();
}

export function movePaymentMode(db: AppDb, id: string, dir: -1 | 1): void {
  const changes = reorder(listPaymentModes(db, { includeHidden: true }), id, dir);
  const now = nowIso();
  db.transaction((tx) => {
    for (const r of changes) tx.update(paymentModes).set({ sortOrder: r.sortOrder, updatedAt: now, dirty: 1 }).where(eq(paymentModes.id, r.id)).run();
  });
}

/** Soft delete; refuses to remove the last live payment mode (an entry always needs one). */
export function deletePaymentMode(db: AppDb, id: string): void {
  const others = db.select({ c: count() }).from(paymentModes)
    .where(and(isNull(paymentModes.deletedAt), ne(paymentModes.id, id))).get()!.c;
  if (others === 0) throw new Error("the last payment mode can't be deleted");
  const now = nowIso();
  db.update(paymentModes).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(eq(paymentModes.id, id)).run();
}

export function restorePaymentMode(db: AppDb, id: string): void {
  db.update(paymentModes).set({ deletedAt: null, updatedAt: nowIso(), dirty: 1 }).where(eq(paymentModes.id, id)).run();
}

/** Un-deletes preset payment modes; custom ones stay deleted. Returns how many. */
export function restoreDefaultPaymentModes(db: AppDb): number {
  return db.update(paymentModes).set({ deletedAt: null, updatedAt: nowIso(), dirty: 1 })
    .where(and(eq(paymentModes.isPreset, 1), isNotNull(paymentModes.deletedAt))).returning({ id: paymentModes.id }).all().length;
}

/** Drag-and-drop over live payment modes (sorted as shown). One transaction; only moved rows get dirty. */
export function reorderPaymentModes(db: AppDb, from: number, to: number): void {
  const changes = moveTo(listPaymentModes(db, { includeHidden: true }), from, to);
  const now = nowIso();
  db.transaction((tx) => {
    for (const r of changes) tx.update(paymentModes).set({ sortOrder: r.sortOrder, updatedAt: now, dirty: 1 }).where(eq(paymentModes.id, r.id)).run();
  });
}
