import type { Entry } from '../db/schema';
import { dailyTotals, type Money } from './reports';

/** 0 = nothing spent, 4 = among the month's costliest days. */
export type Tier = 0 | 1 | 2 | 3 | 4;
export type CalendarDay = Money & { date: string; tier: Tier; incomes: number; expenses: number };

/** Rounding for an amount, by its size: 50 for hundreds, 500 for thousands, 5,000 for ten thousands. */
const stepOf = (n: number) => Math.max(1, 10 ** (String(n).length - 1) / 2);

/**
 * The spending a day must pass to reach shades 2, 3 and 4: the month's own quarter marks, so one rent day doesn't make
 * every other day look the same. Rounded, with a gap between them, so days that cost nearly the same share a shade.
 * With under four spending days there is nothing to compare, so the marks are fixed.
 */
export function shadeMarks(spent: number[]): [number, number, number] {
  const v = spent.filter((n) => n > 0).sort((a, b) => a - b);
  if (v.length < 4) return [500, 1000, 2000];
  const [a, b, c] = [0.25, 0.5, 0.75].map((p) => {
    const n = v[Math.floor(p * (v.length - 1))];
    return Math.round(n / stepOf(n)) * stepOf(n);
  });
  const mid = Math.max(b, a + stepOf(a));
  return [a, mid, Math.max(c, mid + stepOf(mid))];
}

/** Every day of `month` (YYYY-MM) for the Calendar grid: totals, shade, and how many entries of each type. */
export function calendarDays(entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>[], month: string): CalendarDay[] {
  const totals = dailyTotals(entries, month);
  const marks = shadeMarks(Object.values(totals).map((m) => m.outRupees));
  const days = new Map(Object.entries(totals).map(([date, m]): [string, CalendarDay] => [date, {
    ...m, date, incomes: 0, expenses: 0,
    tier: (m.outRupees ? 1 + marks.filter((x) => m.outRupees > x).length : 0) as Tier,
  }]));
  for (const e of entries) {
    const d = days.get(e.occurredDate);
    if (d) d[e.type === 'income' ? 'incomes' : 'expenses']++;
  }
  return [...days.values()];
}
