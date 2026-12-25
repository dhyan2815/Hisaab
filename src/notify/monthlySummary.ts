import { listEntries } from '../db/repo/entries';
import type { AppDb } from '../db/types';
import { buildMonthlySummary, summaryTriggerFor } from '../domain/summary';
import i18n from '../i18n';
import { isMonth, istMonthRange, prevMonth, toISTMonth } from '../lib/dates';
import type { Scheduler } from './scheduler';

const PREFIX = 'monthly-summary:';
/** The id carries the month, so a tap knows which one to open. */
export const summaryId = (month: string) => PREFIX + month;

/** The month (YYYY-MM) a summary notification is about; null for any other notification. */
export function summaryMonth(id: string): string | null {
  const month = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : '';
  return isMonth(month) ? month : null;
}

/**
 * Always on (#103): the synced `summaryEnabled` is ignored. Runs after every entry write and sync, because a month
 * with no entries sends nothing. Pending = this month's, plus last month's until it fires at 09:00 IST on the 1st.
 * One id per month, so a write in early December never cancels November's summary.
 */
export async function rescheduleMonthlySummary(db: AppDb, now: Date, scheduler: Scheduler): Promise<void> {
  const current = toISTMonth(now);
  const months = [prevMonth(current), current].filter((m) => summaryTriggerFor(m) > now);
  for (const month of months) {
    await scheduler.cancel(summaryId(month));
    const { startDate, endDate } = istMonthRange(month);
    if (!listEntries(db, { from: startDate, to: endDate }).length) continue;
    const { title, body } = buildMonthlySummary(month, i18n.t.bind(i18n));
    await scheduler.schedule(summaryId(month), title, body, summaryTriggerFor(month));
  }
}
