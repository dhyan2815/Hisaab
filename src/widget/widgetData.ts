import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { entries } from '../db/schema';
import type { AppDb } from '../db/types';
import { istMonthRange, toISTDate, toISTMonth } from '../lib/dates';

const sumExpenses = (db: AppDb, from: string, to: string) =>
  db.select({ s: sql<number>`coalesce(sum(${entries.amountPaise}), 0)` }).from(entries)
    .where(and(isNull(entries.deletedAt), eq(entries.type, 'expense'), gte(entries.occurredDate, from), lte(entries.occurredDate, to)))
    .get()?.s ?? 0;

/** Today's and this month's spend (expenses only), IST. */
export function widgetData(db: AppDb, now: Date): { todayOutPaise: number; monthOutPaise: number } {
  const today = toISTDate(now);
  const { startDate, endDate } = istMonthRange(toISTMonth(now));
  return { todayOutPaise: sumExpenses(db, today, today), monthOutPaise: sumExpenses(db, startDate, endDate) };
}
