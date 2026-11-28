import { eq } from 'drizzle-orm';
import { entries } from './schema';
import type { AppDb } from './types';
import { TABLES } from '../sync/sync';

/** Deletes every row owned by userId (e.g. pre-sync 'local' dev rows). */
export function purgeUserRows(db: AppDb, userId: string): void {
  db.transaction((tx) => {
    for (const t of Object.values(TABLES) as unknown as (typeof entries)[]) tx.delete(t).where(eq(t.userId, userId)).run();
  });
}
