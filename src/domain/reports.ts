import type { Category, Entry } from '../db/schema';
import { presetName } from '../i18n';
import { istMonthRange } from '../lib/dates';

export type Money = { inRupees: number; outRupees: number };

type MoneyFields = Pick<Entry, 'type' | 'amountRupees'>;

export const addTo = (m: Money, e: MoneyFields): void => {
  if (e.type === 'income') m.inRupees += e.amountRupees;
  else m.outRupees += e.amountRupees;
};

/** IST date → totals for every day of `month` (YYYY-MM), zero days included. */
export function dailyTotals(entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>[], month: string): Record<string, Money> {
  const days = Number(istMonthRange(month).endDate.slice(-2));
  const out: Record<string, Money> = {};
  for (let d = 1; d <= days; d++) out[`${month}-${String(d).padStart(2, '0')}`] = { inRupees: 0, outRupees: 0 };
  for (const e of entries) if (out[e.occurredDate]) addTo(out[e.occurredDate], e);
  return out;
}

type Named = Pick<Category, 'id' | 'name' | 'color' | 'presetKey'>;
type ReportEntry = Pick<Entry, 'type' | 'amountRupees' | 'categoryId'>;

const label = (c: Named | undefined) => (c ? presetName('category', c) : '—');

/**
 * Share per category of one type (expense by default, or income, #40), largest first.
 * Pass every category incl. hidden/deleted so old entries keep their name.
 */
export function categoryBreakdown(entries: ReportEntry[], categories: Named[], type: Entry['type'] = 'expense') {
  const byCat = new Map(categories.map((c) => [c.id, c]));
  const sums = new Map<string, number>();
  for (const e of entries) if (e.type === type) sums.set(e.categoryId, (sums.get(e.categoryId) ?? 0) + e.amountRupees);
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  return [...sums]
    .map(([categoryId, rupees]) => {
      const c = byCat.get(categoryId);
      return { categoryId, name: label(c), color: c?.color ?? '#9E9E9E', rupees, share: rupees / total };
    })
    .sort((a, b) => b.rupees - a.rupees);
}

/** Total in/out of a filtered result set. */
export function filterTotal(entries: MoneyFields[]): Money {
  const m = { inRupees: 0, outRupees: 0 };
  for (const e of entries) addTo(m, e);
  return m;
}
