import type { Entry } from '../db/schema';

/** Opening + Σ income − Σ expense, counting entries on/after startDate (IST dates compare as strings). */
export function computeBalance(
  openingPaise: number,
  startDate: string,
  entries: Pick<Entry, 'type' | 'amountPaise' | 'occurredDate'>[],
): number {
  let total = openingPaise;
  for (const e of entries) {
    if (e.occurredDate < startDate) continue;
    total += e.type === 'income' ? e.amountPaise : -e.amountPaise;
  }
  return total;
}
