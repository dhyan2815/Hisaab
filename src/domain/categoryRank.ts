import type { Category, Entry } from '../db/schema';

export const TOP_N = 7;
export const RANK_DAYS = 90;

/** Entries per category id (caller passes the last RANK_DAYS days of entries). */
export function usageCounts(entries: Pick<Entry, 'categoryId'>[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + 1);
  return m;
}

type Cat = Pick<Category, 'id' | 'sortOrder'>;

/**
 * The chips shown in the Add sheet: the `n` most-used of `cats` (already filtered to one type and
 * to visible rows, in sort_order), ties and no-history falling back to sort_order. The selected
 * category is always shown: if it isn't in the top n it takes the last slot.
 */
export function topCategories<T extends Cat>(cats: T[], usage: Map<string, number>, selectedId?: string, n = TOP_N): T[] {
  const ranked = cats
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (usage.get(b.c.id) ?? 0) - (usage.get(a.c.id) ?? 0) || a.c.sortOrder - b.c.sortOrder || a.i - b.i)
    .map((x) => x.c);
  const top = ranked.slice(0, n);
  const sel = selectedId ? cats.find((c) => c.id === selectedId) : undefined;
  // Only possible when cats.length > n, so the last slot exists.
  if (sel && !top.includes(sel)) top[n - 1] = sel;
  return top;
}
