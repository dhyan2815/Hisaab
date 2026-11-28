import type { Entry } from '../db/schema';
import { istMonthRange } from '../lib/dates';

export type Money = { inPaise: number; outPaise: number };

type MoneyFields = Pick<Entry, 'type' | 'amountPaise'>;

export const addTo = (m: Money, e: MoneyFields): void => {
  if (e.type === 'income') m.inPaise += e.amountPaise;
  else m.outPaise += e.amountPaise;
};

/** IST date → totals for every day of `month` (YYYY-MM), zero days included. */
export function dailyTotals(entries: Pick<Entry, 'type' | 'amountPaise' | 'occurredDate'>[], month: string): Record<string, Money> {
  const days = Number(istMonthRange(month).endDate.slice(-2));
  const out: Record<string, Money> = {};
  for (let d = 1; d <= days; d++) out[`${month}-${String(d).padStart(2, '0')}`] = { inPaise: 0, outPaise: 0 };
  for (const e of entries) if (out[e.occurredDate]) addTo(out[e.occurredDate], e);
  return out;
}
