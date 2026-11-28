import { eq } from 'drizzle-orm';
import { budgetAlertsSent, budgets, categories, entries, favorites, paymentModes, settings } from './schema';
import type { AppDb } from './types';

export const SYNCED = [categories, paymentModes, entries, budgets, budgetAlertsSent, favorites, settings] as const;

/** Deletes every row owned by userId (e.g. pre-sync 'local' dev rows). */
export function purgeUserRows(db: AppDb, userId: string): void {
  db.transaction((tx) => {
    for (const t of SYNCED) tx.delete(t).where(eq(t.userId, userId)).run();
  });
}
