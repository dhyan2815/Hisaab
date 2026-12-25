import type { EntryFilter } from '../db/repo/entries';
import type { Category, Entry } from '../db/schema';

/** The Home cards ignore the In/Out type: it narrows the list only, so Net stays In − Out. */
export const cardFilter = ({ type: _, ...rest }: EntryFilter): EntryFilter => rest;

/** The page filter of Home and Calendar keeps only type and categories, whatever else the filter sheet returns. */
export const categoryFilter = ({ type, categoryIds }: EntryFilter): EntryFilter =>
  ({ type, categoryIds: categoryIds?.length ? categoryIds : undefined });

/** How many parts of a page filter are on; 0 = not filtered. */
export const filterCount = (f: EntryFilter): number => (f.type ? 1 : 0) + (f.categoryIds?.length ?? 0);

/** The filter can only match income, so a page has no spending to show. */
export const incomeOnly = (f: EntryFilter, cats: ReadonlyMap<string, Pick<Category, 'type'>>): boolean =>
  f.type === 'income' || (!!f.categoryIds?.length && f.categoryIds.every((id) => cats.get(id)?.type === 'income'));

/** Net card: unsigned amount, with the sign and colour carried separately. */
export const netParts = (net: number) => ({
  rupees: Math.abs(net),
  type: net > 0 ? ('income' as const) : net < 0 ? ('expense' as const) : undefined,
  prefix: net > 0 ? '+' : net < 0 ? '−' : '',
});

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

export type DayRow<T extends E & Pick<Entry, 'occurredAt'>> =
  | { kind: 'day'; date: string; net: number }
  | { kind: 'entry'; entry: T };

/** Entries (newest first, as given) under IST day headers, each header with the day's income − expense. */
export function dayRows<T extends E & Pick<Entry, 'occurredAt'>>(entries: T[]): DayRow<T>[] {
  const out: DayRow<T>[] = [];
  let head: { kind: 'day'; date: string; net: number } | undefined;
  for (const entry of entries) {
    if (!head || head.date !== entry.occurredDate) out.push((head = { kind: 'day', date: entry.occurredDate, net: 0 }));
    head.net += entry.type === 'income' ? entry.amountRupees : -entry.amountRupees;
    out.push({ kind: 'entry', entry });
  }
  return out;
}

type G = E & Pick<Entry, 'occurredAt' | 'id' | 'categoryId'>;

export type ListRow<T extends G> =
  | DayRow<T>
  | { kind: 'group'; key: string; date: string; type: Entry['type']; categoryId: string; count: number; totalRupees: number; entries: T[] }
  | { kind: 'member'; key: string; entry: T; last: boolean };

/**
 * Same-day accordion: 2+ entries of one day with the same type and category fold into a group row
 * keyed `date:type:categoryId`, placed where its newest member was. Expanded groups are followed by
 * their members (newest first), the final one marked `last` so its connector ends there. Single entries and day headers pass through unchanged.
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
    if (expanded.has(k)) list.forEach((entry, i) => out.push({ kind: 'member', key: k, entry, last: i === list.length - 1 }));
  }
  return out;
}

/**
 * Paging over a fully loaded, newest-first list (Calendar): the oldest day the page shows, or undefined when
 * nothing older is left. A page always finishes the day it reaches, so a cut only exists if an entry predates it.
 */
export function pageCut(entries: Pick<Entry, 'occurredDate'>[], want: number): string | undefined {
  const cut = entries.length > want ? entries[want - 1].occurredDate : undefined;
  return cut && entries[entries.length - 1].occurredDate < cut ? cut : undefined;
}

/** FlashList key: `d<date>`, `g:<group key>`, `m:<id>`, or the entry id. */
export const rowKey = (r: ListRow<G>): string =>
  r.kind === 'day' ? `d${r.date}` : r.kind === 'group' ? `g:${r.key}`
  : r.kind === 'member' ? `m:${r.entry.id}` : r.entry.id;
