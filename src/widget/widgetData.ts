import { and, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import { entries, paymentModes, settings } from '../db/schema';
import { modeIdsForPot } from '../domain/pots';
import { computePotBalances, potOpenings } from '../domain/balance';
import { listEntries } from '../db/repo/entries';
import { listTransfers } from '../db/repo/transfers';
import type { AppDb } from '../db/types';
import i18n, { monthShort, type Language } from '../i18n';
import { istMonthRange, toISTDate, toISTMonth } from '../lib/dates';

const sumExpenses = (db: AppDb, from: string, to: string, modeIds?: string[]) =>
  db.select({ s: sql<number>`coalesce(sum(${entries.amountRupees}), 0)` }).from(entries)
    .where(and(isNull(entries.deletedAt), eq(entries.type, 'expense'), gte(entries.occurredDate, from), lte(entries.occurredDate, to),
      modeIds ? inArray(entries.paymentModeId, modeIds) : undefined))
    .get()?.s ?? 0;

/** Today's and this month's spend (expenses only), IST. */
export function widgetData(db: AppDb, now: Date): {
  todayOutRupees: number; monthOutRupees: number; monthByPot?: { cash: number; online: number }; balances?: { cash: number; online: number };
} {
  const today = toISTDate(now);
  const { startDate, endDate } = istMonthRange(toISTMonth(now));
  const monthOutRupees = sumExpenses(db, startDate, endDate);
  const out = { todayOutRupees: sumExpenses(db, today, today), monthOutRupees };
  // Cash vs Online on (#19): this month's spend by pot. Deleted modes still count toward their pot.
  const s = db.select().from(settings).get();
  if (!s?.potsEnabled) return out;
  const modes = db.select().from(paymentModes).all();
  // Balances set up (#19): the pot balances; otherwise this month's spend by pot.
  const open = potOpenings(s);
  if (open) {
    const from = [open.cashStartDate, open.onlineStartDate].sort()[0];
    const { cash, online } = computePotBalances(open, modes, listEntries(db, { from }), listTransfers(db, { from }));
    return { ...out, balances: { cash, online } };
  }
  const cash = sumExpenses(db, startDate, endDate, modeIdsForPot(modes, 'cash'));
  return { ...out, monthByPot: { cash, online: monthOutRupees - cash } };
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
