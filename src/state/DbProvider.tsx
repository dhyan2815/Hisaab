import { asc, desc, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { migrateDb, openDb } from '../db/client';
import { entryFilterWhere, type EntryFilter } from '../db/repo/entries';
import { categories, entries, paymentModes } from '../db/schema';
import { seedPresets } from '../db/seed';

type ExpoDb = ReturnType<typeof openDb>;

// Task 12 replaces this with the signed-in Supabase user. 'local' rows are dev-only and never synced.
export const LOCAL_USER_ID = 'local';

const db = openDb();
const DbContext = createContext<{ db: ExpoDb; userId: string } | null>(null);

/** Runs migrations + preset seed, then renders children. Until then renders nothing (splash stays up). */
export function DbProvider({ children, onReady }: { children: ReactNode; onReady?: () => void }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    migrateDb(db)
      .then(() => seedPresets(db, LOCAL_USER_ID))
      .then(() => setReady(true), setError);
  }, []);
  useEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);
  if (error) throw error; // surfaces in expo-router's ErrorBoundary
  if (!ready) return null;
  return <DbContext.Provider value={{ db, userId: LOCAL_USER_ID }}>{children}</DbContext.Provider>;
}

export function useDb() {
  const ctx = useContext(DbContext);
  if (!ctx) throw new Error('useDb outside DbProvider');
  return ctx;
}

const filterKey = (f?: EntryFilter, limit?: number) => JSON.stringify([f ?? {}, limit ?? 0]);

/** Live, non-deleted entries matching filter, newest first. Re-renders on any table change. */
export function useLiveEntries(filter?: EntryFilter, limit?: number) {
  const { db } = useDb();
  const q = db.select().from(entries).where(entryFilterWhere(filter))
    .orderBy(desc(entries.occurredAt), desc(entries.createdAt));
  return useLiveQuery(limit ? q.limit(limit) : q, [filterKey(filter, limit)]).data;
}

/** All categories incl. hidden (rows need names for old entries); filter hidden in pickers. */
export function useLiveCategories() {
  const { db } = useDb();
  return useLiveQuery(
    db.select().from(categories).where(isNull(categories.deletedAt)).orderBy(asc(categories.sortOrder), asc(categories.name)),
  ).data;
}

export function useLivePaymentModes() {
  const { db } = useDb();
  return useLiveQuery(
    db.select().from(paymentModes).where(isNull(paymentModes.deletedAt)).orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name)),
  ).data;
}

export const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
