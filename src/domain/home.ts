import type { Entry, Transfer } from '../db/schema';
import { addDays } from '../lib/dates';

type E = Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>;

export type DayGroup<T extends E> = { date: string; netRupees: number; entries: T[] };

/** Consecutive entries (newest first) grouped by IST day, each with income − expense for the day. */
export function groupByDay<T extends E>(entries: T[]): DayGroup<T>[] {
  const out: DayGroup<T>[] = [];
  for (const e of entries) {
    let g = out[out.length - 1];
    if (!g || g.date !== e.occurredDate) out.push((g = { date: e.occurredDate, netRupees: 0, entries: [] }));
    g.entries.push(e);
    g.netRupees += e.type === 'income' ? e.amountRupees : -e.amountRupees;
  }
  return out;
}

/** Expense rupees per day for the `days` days ending at `end`, oldest first (Home sparkline). */
export function dailySpend(entries: E[], end: string, days: number): number[] {
  const index = new Map(Array.from({ length: days }, (_, i) => [addDays(end, i - days + 1), i]));
  const out = new Array<number>(days).fill(0);
  for (const e of entries) {
    const i = index.get(e.occurredDate);
    if (i !== undefined && e.type === 'expense') out[i] += e.amountRupees;
  }
  return out;
}

export type DayRow<T extends E & Pick<Entry, 'occurredAt'>> =
  | { kind: 'day'; date: string; net: number }
  | { kind: 'entry'; entry: T }
  | { kind: 'transfer'; transfer: Transfer };

/**
 * Entries and transfers (#19), newest first, under IST day headers. A day's net counts entries only:
 * moving money between pots is never income or spending.
 */
export function dayRows<T extends E & Pick<Entry, 'occurredAt'>>(entries: T[], transfers: Transfer[]): DayRow<T>[] {
  const items = [
    ...entries.map((entry) => ({ at: entry.occurredAt, date: entry.occurredDate, row: { kind: 'entry' as const, entry } })),
    ...transfers.map((transfer) => ({ at: transfer.occurredAt, date: transfer.occurredDate, row: { kind: 'transfer' as const, transfer } })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const out: DayRow<T>[] = [];
  let head: { kind: 'day'; date: string; net: number } | undefined;
  for (const it of items) {
    if (!head || head.date !== it.date) out.push((head = { kind: 'day', date: it.date, net: 0 }));
    if (it.row.kind === 'entry') head.net += it.row.entry.type === 'income' ? it.row.entry.amountRupees : -it.row.entry.amountRupees;
    out.push(it.row);
  }
  return out;
}
