import { and, eq } from 'drizzle-orm';
import { listBudgets } from '../db/repo/budgets';
import { listEntries } from '../db/repo/entries';
import { budgetAlertsSent, categories } from '../db/schema';
import type { AppDb } from '../db/types';
import { nowIso } from '../db/now';
import { budgetProgress, thresholdsToSend, type Threshold } from '../domain/budgets';
import i18n, { presetName } from '../i18n';
import { istMonthRange, toISTMonth } from '../lib/dates';
import { presetId } from '../lib/ids';
import { formatINR } from '../lib/money';

export type Notify = (title: string, body: string) => Promise<void>;

/** For the current IST month, sends each budget's missing 80/100% alerts once and records them. */
export async function checkBudgetAlerts(db: AppDb, userId: string, now: Date, notify: Notify): Promise<void> {
  const month = toISTMonth(now);
  const { startDate, endDate } = istMonthRange(month);
  const monthEntries = listEntries(db, { from: startDate, to: endDate });
  for (const b of listBudgets(db)) {
    const { spentRupees, ratio } = budgetProgress(b, monthEntries);
    const sent = db.select({ th: budgetAlertsSent.threshold }).from(budgetAlertsSent)
      .where(and(eq(budgetAlertsSent.budgetId, b.id), eq(budgetAlertsSent.month, month))).all()
      .map((r) => r.th as Threshold);
    const due = thresholdsToSend(ratio, sent);
    if (!due.length) continue;
    const cat = b.categoryId ? db.select().from(categories).where(eq(categories.id, b.categoryId)).get() : undefined;
    const scope = cat ? presetName('category', cat) : i18n.t('budgets.overall');
    for (const threshold of due) {
      // Record first: a duplicate alert is worse than a missed one if notify throws mid-way.
      const ts = nowIso();
      db.insert(budgetAlertsSent)
        // Deterministic: two devices crossing the same threshold write the same row, not a unique-index clash on pull.
        .values({ id: presetId(userId, `alert:${b.id}:${month}:${threshold}`), userId, budgetId: b.id, month, threshold, createdAt: ts, updatedAt: ts, dirty: 1 })
        .onConflictDoNothing().run();
      await notify(
        i18n.t(threshold === 100 ? 'budgets.alertOver' : 'budgets.alertNear', { scope }),
        i18n.t('budgets.alertBody', { spent: formatINR(spentRupees), limit: formatINR(b.limitRupees) }),
      );
    }
  }
}
