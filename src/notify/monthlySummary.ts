import { listEntries } from '../db/repo/entries';
import { getSettings } from '../db/repo/settings';
import { categories, paymentModes } from '../db/schema';
import type { AppDb } from '../db/types';
import { buildMonthlySummary, summaryTriggerFor } from '../domain/summary';
import { computePotBalances, potOpenings } from '../domain/balance';
import { listTransfers } from '../db/repo/transfers';
import i18n from '../i18n';
import { istMonthRange, prevMonth, toISTMonth } from '../lib/dates';
import type { Scheduler } from './scheduler';

export const summaryId = (month: string) => `monthly-summary:${month}`;

/**
 * Local notifications have fixed text, so every entry write re-schedules the pending summaries with fresh totals.
 * Pending = this month's, plus last month's until it fires at 09:00 IST on the 1st. One id per month, so a write
 * in early December never cancels November's summary.
 */
export async function rescheduleMonthlySummary(db: AppDb, userId: string, now: Date, scheduler: Scheduler): Promise<void> {
  const current = toISTMonth(now);
  const months = [prevMonth(current), current].filter((m) => summaryTriggerFor(m) > now);
  const s = getSettings(db, userId);
  const { summaryEnabled, potsEnabled } = s;
  const open = potOpenings(s);
  const t = i18n.t.bind(i18n);
  const cats = summaryEnabled ? db.select().from(categories).all() : [];
  // Cash vs Online (#19): deleted modes included so old entries keep their pot.
  const pots = summaryEnabled && potsEnabled ? { modes: db.select().from(paymentModes).all() } : undefined;
  for (const month of months) {
    await scheduler.cancel(summaryId(month));
    if (!summaryEnabled) continue;
    const { startDate, endDate } = istMonthRange(month);
    // Pot balances at the month's end (#19), only once both pots are set up.
    const from = open && [open.cashStartDate, open.onlineStartDate].sort()[0];
    const closing = pots && open && from! <= endDate
      ? computePotBalances(open, pots.modes, listEntries(db, { from: from!, to: endDate }), listTransfers(db, { from: from!, to: endDate }))
      : undefined;
    const { title, body } = buildMonthlySummary(month, listEntries(db, { from: startDate, to: endDate }), cats, t, pots && { ...pots, closing });
    await scheduler.schedule(summaryId(month), title, body, summaryTriggerFor(month));
  }
}
