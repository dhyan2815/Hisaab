import type { Budget, Entry } from '../db/schema';

export type Threshold = 80 | 100;
export const THRESHOLDS: Threshold[] = [80, 100];

/** Overall budget = all expenses; category budget = that category's expenses. */
export function budgetProgress(
  budget: Pick<Budget, 'categoryId' | 'limitPaise'>,
  monthEntries: Pick<Entry, 'type' | 'amountPaise' | 'categoryId'>[],
): { spentPaise: number; ratio: number } {
  let spentPaise = 0;
  for (const e of monthEntries) {
    if (e.type === 'expense' && (budget.categoryId === null || e.categoryId === budget.categoryId)) spentPaise += e.amountPaise;
  }
  return { spentPaise, ratio: spentPaise / budget.limitPaise };
}

export function thresholdsToSend(ratio: number, alreadySent: Threshold[]): Threshold[] {
  return THRESHOLDS.filter((th) => ratio * 100 >= th && !alreadySent.includes(th));
}
