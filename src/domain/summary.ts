import type { TFunction } from 'i18next';
import { istDateTime, nextMonth, toISTMonth } from '../lib/dates';

/** The summary for `month` (YYYY-MM) fires on the 1st of the next month at 09:00 IST. */
export const summaryTriggerFor = (month: string): Date => istDateTime(`${nextMonth(month)}-01`, '09:00');

export const nextSummaryTrigger = (now: Date): Date => summaryTriggerFor(toISTMonth(now));

/** No amounts or categories (#103): a locked phone can show this text to anyone. Reports has the figures. */
export const buildMonthlySummary = (month: string, t: TFunction): { title: string; body: string } => ({
  title: t('summary.title', { month: t(`months.${Number(month.slice(5))}`) }),
  body: t('summary.body'),
});
