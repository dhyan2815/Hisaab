import type { Budget, Entry } from '../db/schema';

export type Threshold = 80 | 100;
export const THRESHOLDS: Threshold[] = [80, 100];

/** Overall budget = all expenses; category budget = that category's expenses. */
export function budgetProgress(
  budget: Pick<Budget, 'categoryId' | 'limitRupees'>,
  monthEntries: Pick<Entry, 'type' | 'amountRupees' | 'categoryId'>[],
): { spentRupees: number; ratio: number } {
  let spentRupees = 0;
  for (const e of monthEntries) {
    if (e.type === 'expense' && (budget.categoryId === null || e.categoryId === budget.categoryId)) spentRupees += e.amountRupees;
  }
  return { spentRupees, ratio: spentRupees / budget.limitRupees };
}

export function thresholdsToSend(ratio: number, alreadySent: Threshold[]): Threshold[] {
  return THRESHOLDS.filter((th) => ratio * 100 >= th && !alreadySent.includes(th));
}

/** Whole percent for labels, rounded down so "100%" never shows before the 100% alert. */
export const percentUsed = (spentRupees: number, limitRupees: number): number => Math.floor((spentRupees * 100) / limitRupees);
