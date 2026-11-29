import type { Entry } from '../db/schema';
import { addDays } from '../lib/dates';

type E = Pick<Entry, 'type' | 'amountPaise' | 'occurredDate'>;

export type DayGroup<T extends E> = { date: string; netPaise: number; entries: T[] };

/** Consecutive entries (newest first) grouped by IST day, each with income − expense for the day. */
export function groupByDay<T extends E>(entries: T[]): DayGroup<T>[] {
  const out: DayGroup<T>[] = [];
  for (const e of entries) {
    let g = out[out.length - 1];
    if (!g || g.date !== e.occurredDate) out.push((g = { date: e.occurredDate, netPaise: 0, entries: [] }));
    g.entries.push(e);
    g.netPaise += e.type === 'income' ? e.amountPaise : -e.amountPaise;
  }
  return out;
}

/** Expense paise per day for the `days` days ending at `end`, oldest first (Home sparkline). */
export function dailySpend(entries: E[], end: string, days: number): number[] {
  const index = new Map(Array.from({ length: days }, (_, i) => [addDays(end, i - days + 1), i]));
  const out = new Array<number>(days).fill(0);
  for (const e of entries) {
    const i = index.get(e.occurredDate);
    if (i !== undefined && e.type === 'expense') out[i] += e.amountPaise;
  }
  return out;
}
