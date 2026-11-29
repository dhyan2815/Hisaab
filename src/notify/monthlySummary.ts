import { listEntries } from '../db/repo/entries';
import { getSettings } from '../db/repo/settings';
import { categories, paymentModes } from '../db/schema';
import type { AppDb } from '../db/types';
import { buildMonthlySummary, summaryTriggerFor } from '../domain/summary';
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
  const { summaryEnabled, potsEnabled } = getSettings(db, userId);
  const t = i18n.t.bind(i18n);
  const cats = summaryEnabled ? db.select().from(categories).all() : [];
  // Cash vs Online (#19): deleted modes included so old entries keep their pot.
  const pots = summaryEnabled && potsEnabled ? { modes: db.select().from(paymentModes).all() } : undefined;
  for (const month of months) {
    await scheduler.cancel(summaryId(month));
    if (!summaryEnabled) continue;
    const { startDate, endDate } = istMonthRange(month);
    const { title, body } = buildMonthlySummary(month, listEntries(db, { from: startDate, to: endDate }), cats, t, pots);
    await scheduler.schedule(summaryId(month), title, body, summaryTriggerFor(month));
  }
}
