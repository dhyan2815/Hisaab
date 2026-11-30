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

type G = E & Pick<Entry, 'occurredAt' | 'id' | 'categoryId'>;

export type ListRow<T extends G> =
  | DayRow<T>
  | { kind: 'group'; key: string; date: string; type: Entry['type']; categoryId: string; count: number; totalRupees: number; entries: T[] }
  | { kind: 'member'; key: string; entry: T };

/**
 * Same-day accordion: 2+ entries of one day with the same type and category fold into a group row
 * keyed `date:type:categoryId`, placed where its newest member was. Expanded groups are followed by
 * their members (newest first). Transfers, single entries and day headers pass through unchanged.
 */
export function groupRows<T extends G>(rows: DayRow<T>[], expanded: ReadonlySet<string>): ListRow<T>[] {
  const keyOf = (e: T) => `${e.occurredDate}:${e.type}:${e.categoryId}`;
  const members = new Map<string, T[]>();
  for (const r of rows) if (r.kind === 'entry') {
    const k = keyOf(r.entry);
    members.set(k, [...(members.get(k) ?? []), r.entry]);
  }
  const out: ListRow<T>[] = [];
  const done = new Set<string>();
  for (const r of rows) {
    if (r.kind !== 'entry') { out.push(r); continue; }
    const k = keyOf(r.entry);
    const list = members.get(k)!;
    if (list.length < 2) { out.push(r); continue; }
    if (done.has(k)) continue;
    done.add(k);
    out.push({
      kind: 'group', key: k, date: r.entry.occurredDate, type: r.entry.type, categoryId: r.entry.categoryId,
      count: list.length, totalRupees: list.reduce((s, e) => s + e.amountRupees, 0), entries: list,
    });
    if (expanded.has(k)) for (const entry of list) out.push({ kind: 'member', key: k, entry });
  }
  return out;
}

/** FlashList key: `d<date>`, `t<id>`, `g:<group key>`, `m:<id>`, or the entry id. */
export const rowKey = (r: ListRow<G>): string =>
  r.kind === 'day' ? `d${r.date}` : r.kind === 'transfer' ? `t${r.transfer.id}` : r.kind === 'group' ? `g:${r.key}`
  : r.kind === 'member' ? `m:${r.entry.id}` : r.entry.id;
