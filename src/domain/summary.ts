import type { TFunction } from 'i18next';
import type { Category, Entry, PaymentMode } from '../db/schema';
import { modeIdsForPot } from './pots';
import { istDateTime, nextMonth, toISTMonth } from '../lib/dates';
import { formatINR } from '../lib/money';

/** The summary for `month` (YYYY-MM) fires on the 1st of the next month at 09:00 IST. */
export const summaryTriggerFor = (month: string): Date => istDateTime(`${nextMonth(month)}-01`, '09:00');

export const nextSummaryTrigger = (now: Date): Date => summaryTriggerFor(toISTMonth(now));

export function buildMonthlySummary(
  month: string,
  entries: Pick<Entry, 'type' | 'amountRupees' | 'categoryId' | 'paymentModeId'>[],
  categories: Pick<Category, 'id' | 'name' | 'presetKey'>[],
  t: TFunction,
  /** Cash vs Online on (#19): add the month's spend by pot. */
  pots?: { modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[]; closing?: { cash: number; online: number } },
): { title: string; body: string } {
  let spent = 0;
  let earned = 0;
  const byCat = new Map<string, number>();
  for (const e of entries) {
    if (e.type === 'income') earned += e.amountRupees;
    else {
      spent += e.amountRupees;
      byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + e.amountRupees);
    }
  }
  const monthName = t(`months.${Number(month.slice(5))}`);
  const net = earned - spent;
  let body = t(net < 0 ? 'summary.bodyOverspent' : 'summary.bodySaved', {
    month: monthName, spent: formatINR(spent), earned: formatINR(earned), net: formatINR(Math.abs(net)),
  });
  const topId = [...byCat].sort((a, b) => b[1] - a[1])[0]?.[0];
  const top = categories.find((c) => c.id === topId);
  if (top) body += ' ' + t('summary.top', { name: top.presetKey ? t(`category.${top.presetKey}`, { defaultValue: top.name }) : top.name });
  if (pots) {
    const cash = new Set(modeIdsForPot(pots.modes, 'cash'));
    let cashOut = 0;
    for (const e of entries) if (e.type === 'expense' && cash.has(e.paymentModeId)) cashOut += e.amountRupees;
    body += '\n' + t('summary.potSplit', { cash: formatINR(cashOut), online: formatINR(spent - cashOut) });
    if (pots.closing) body += '\n' + t('summary.potClosing', { cash: signedINR(pots.closing.cash), online: signedINR(pots.closing.online) });
  }
  return { title: t('summary.title', { month: monthName }), body };
}

/** A pot can be below zero: −₹50.00. */
const signedINR = (p: number) => (p < 0 ? '−' : '') + formatINR(Math.abs(p));
