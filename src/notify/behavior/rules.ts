import { listBudgets } from '../../db/repo/budgets';
import { entryDaySums, entrySums } from '../../db/repo/entries';
import { getSettings } from '../../db/repo/settings';
import { paymentModes, type Entry } from '../../db/schema';
import type { AppDb } from '../../db/types';
import { balanceAt } from '../../domain/balance';
import { addDays, istMonthRange, prevMonth, toISTDate, weekdayKey } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import type { Category } from './catalog';

export type Candidate = { category: Exclude<Category, 'general'>; values: { amount?: string; days?: number }; key?: string };

const LOW_BALANCE_FLOOR = 500;
const OVERSPEND_FLOOR = 500;
const STREAKS = [3, 7, 14, 30];

type DayRow = Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>;

const total = (rows: DayRow[], type: Entry['type'], from: string, to: string) =>
  rows.reduce((sum, e) => (e.type === type && e.occurredDate >= from && e.occurredDate <= to ? sum + e.amountRupees : sum), 0);

/** The behaviour categories that apply right now (#41), most important first. Integer math only. */
export function evaluate(db: AppDb, userId: string, now: Date): Candidate[] {
  const today = toISTDate(now);
  const yesterday = addDays(today, -1);
  const rows: DayRow[] = entryDaySums(db).all(); // a few hundred rows a year; every rule needs only day totals
  const dates = new Set(rows.map((e) => e.occurredDate));
  // History: days from the first entry up to yesterday, at most 14.
  let n = 0;
  for (let i = 1; i <= 14; i++) if (rows.some((e) => e.occurredDate <= addDays(today, -i))) n = i;
  const spent = total(rows, 'expense', addDays(today, -n), yesterday);
  const todaySpend = total(rows, 'expense', today, today);
  const out: Candidate[] = [];

  const balance = balanceAt(getSettings(db, userId), db.select().from(paymentModes).all(), entrySums(db, { to: today }).all(), 'all');
  if (balance !== null) {
    const low = n < 7 || spent === 0 ? balance < LOW_BALANCE_FLOOR : balance * n <= 3 * spent;
    if (low) out.push({ category: 'lowBalance', values: balance > 0 ? { amount: formatINR(balance) } : {} });
  }
  if (todaySpend >= OVERSPEND_FLOOR && spent > 0 && todaySpend * n >= 2 * spent) {
    out.push({ category: 'overspend', values: { amount: formatINR(todaySpend) } });
  }
  if (!rows.some((e) => e.type === 'expense' && e.occurredDate === today)) out.push({ category: 'noLog', values: {} });
  const milestone = findMilestone(db, rows, dates, today);
  if (milestone) out.push({ category: 'milestone', ...milestone });
  return out;
}

function findMilestone(db: AppDb, rows: DayRow[], dates: Set<string>, today: string): Omit<Candidate, 'category'> | null {
  if (today.endsWith('-01')) {
    const month = prevMonth(today.slice(0, 7));
    const { startDate, endDate } = istMonthRange(month);
    const saved = total(rows, 'income', startDate, endDate) - total(rows, 'expense', startDate, endDate);
    // No amount (#103): it would sit on the lock screen the same day as the amount-free monthly summary.
    if (saved > 0) return { values: {}, key: `month:${month}` };
  }
  if (weekdayKey(today) === 'mon') {
    const monday = addDays(today, -7);
    const sunday = addDays(today, -1);
    const overall = listBudgets(db).find((b) => b.categoryId === null);
    const week = total(rows, 'expense', monday, sunday);
    const daysInMonth = Number(istMonthRange(sunday.slice(0, 7)).endDate.slice(8));
    if (overall && week > 0 && week * daysInMonth <= overall.limitRupees * 7) return { values: {}, key: `week:${monday}` };
  }
  let days = 0;
  while (dates.has(addDays(today, -days))) days++;
  return STREAKS.includes(days) ? { values: { days }, key: `streak:${days}:${addDays(today, 1 - days)}` } : null;
}
