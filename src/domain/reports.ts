import type { Category, Entry } from '../db/schema';
import { presetName } from '../i18n';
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

type Named = Pick<Category, 'id' | 'name' | 'color' | 'presetKey'>;
type ReportEntry = Pick<Entry, 'type' | 'amountPaise' | 'categoryId'>;

const label = (c: Named | undefined) => (c ? presetName('category', c) : '—');

/** Expense paise per category id. */
function expenseByCategory(entries: ReportEntry[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of entries) if (e.type === 'expense') m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + e.amountPaise);
  return m;
}

/** Expense share per category, largest first. Pass every category incl. hidden/deleted so old entries keep their name. */
export function categoryBreakdown(entries: ReportEntry[], categories: Named[]) {
  const byCat = new Map(categories.map((c) => [c.id, c]));
  const sums = expenseByCategory(entries);
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  return [...sums]
    .map(([categoryId, paise]) => {
      const c = byCat.get(categoryId);
      return { categoryId, name: label(c), color: c?.color ?? '#9E9E9E', paise, share: paise / total };
    })
    .sort((a, b) => b.paise - a.paise);
}

/** In/out per month (YYYY-MM), in the order given; months without entries are zeros. */
export function monthlyTrend(entries: Pick<Entry, 'type' | 'amountPaise' | 'occurredDate'>[], months: string[]): ({ month: string } & Money)[] {
  const out = new Map(months.map((month) => [month, { month, inPaise: 0, outPaise: 0 }]));
  for (const e of entries) {
    const m = out.get(e.occurredDate.slice(0, 7));
    if (m) addTo(m, e);
  }
  return [...out.values()];
}

/** Expense per category, this month vs last; pctChange is a whole percent, null when last month was 0. */
export function monthVsMonth(curr: ReportEntry[], prev: ReportEntry[], categories: Named[]) {
  const byCat = new Map(categories.map((c) => [c.id, c]));
  const c = expenseByCategory(curr);
  const p = expenseByCategory(prev);
  return [...new Set([...c.keys(), ...p.keys()])]
    .map((categoryId) => {
      const currPaise = c.get(categoryId) ?? 0;
      const prevPaise = p.get(categoryId) ?? 0;
      return {
        categoryId, name: label(byCat.get(categoryId)), currPaise, prevPaise,
        pctChange: prevPaise ? Math.round(((currPaise - prevPaise) / prevPaise) * 100) : null,
      };
    })
    .sort((a, b) => b.currPaise - a.currPaise || b.prevPaise - a.prevPaise);
}

/** Total in/out of a filtered result set. */
export function filterTotal(entries: MoneyFields[]): Money {
  const m = { inPaise: 0, outPaise: 0 };
  for (const e of entries) addTo(m, e);
  return m;
}
