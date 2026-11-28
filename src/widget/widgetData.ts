import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { entries } from '../db/schema';
import type { AppDb } from '../db/types';
import i18n, { monthShort, type Language } from '../i18n';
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

/**
 * Labels naming the IST day and month the amounts are for ("30 Nov", "November"). The home screen
 * re-renders the widget only every 30 min, so after midnight it still says which day it shows.
 */
export function widgetLabels(now: Date, lng: Language): { day: string; month: string } {
  const t = i18n.getFixedT(lng);
  const ymd = toISTDate(now);
  return { day: `${Number(ymd.slice(8))} ${monthShort(ymd.slice(0, 7), t)}`, month: t(`months.${Number(ymd.slice(5, 7))}`) };
}
