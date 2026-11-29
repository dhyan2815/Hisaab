import { asc, eq, isNull } from 'drizzle-orm';
import { budgets, type Budget } from '../schema';
import type { AppDb } from '../types';
import { nowIso } from '../now';
import { presetId } from '../../lib/ids';
import { MAX_RUPEES } from '../../components/keypad';

export type { Budget };

/** Deterministic id per scope: one budget per (user, category|overall), idempotent across devices. */
export const budgetId = (userId: string, categoryId: string | null) => presetId(userId, `budget:${categoryId ?? 'overall'}`);

export function upsertBudget(db: AppDb, userId: string, categoryId: string | null, limitRupees: number): Budget {
  if (!Number.isInteger(limitRupees) || limitRupees <= 0 || limitRupees > MAX_RUPEES) throw new Error('limitRupees must be a positive integer');
  const now = nowIso();
  return db.insert(budgets)
    .values({ id: budgetId(userId, categoryId), userId, categoryId, limitRupees, createdAt: now, updatedAt: now, dirty: 1 })
    .onConflictDoUpdate({ target: budgets.id, set: { limitRupees, deletedAt: null, updatedAt: now, dirty: 1 } })
    .returning().get();
}

export function removeBudget(db: AppDb, id: string): void {
  const now = nowIso();
  db.update(budgets).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(eq(budgets.id, id)).run();
}

export function listBudgets(db: AppDb): Budget[] {
  return db.select().from(budgets).where(isNull(budgets.deletedAt)).orderBy(asc(budgets.createdAt)).all();
}
