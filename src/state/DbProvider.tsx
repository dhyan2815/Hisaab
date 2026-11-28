import { asc, desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { migrateDb, openDb } from '../db/client';
import { entryFilterWhere, type EntryFilter } from '../db/repo/entries';
import { getSettings } from '../db/repo/settings';
import { budgets, categories, entries, favorites, paymentModes, settings, type Settings } from '../db/schema';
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
      .then(() => {
        seedPresets(db, LOCAL_USER_ID);
        getSettings(db, LOCAL_USER_ID); // default row exists before the first frame reads it
      })
      .then(() => setReady(true), setError);
  }, []);
  useEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);
  if (error) {
    SplashScreen.hideAsync(); // otherwise the error screen stays hidden behind the splash
    throw error; // surfaces in expo-router's ErrorBoundary
  }
  if (!ready) return null;
  return <DbContext.Provider value={{ db, userId: LOCAL_USER_ID }}>{children}</DbContext.Provider>;
}

export function useDb() {
  const ctx = useContext(DbContext);
  if (!ctx) throw new Error('useDb outside DbProvider');
  return ctx;
}

const filterKey = (f?: EntryFilter, limit?: number) => JSON.stringify([f ?? {}, limit ?? 0]);

/**
 * useLiveQuery starts with [] and resolves async; the first frame after the splash must show real
 * rows, so until the live result arrives we return the same query run synchronously.
 */
function useLive<T>(query: { all(): T[] } & Parameters<typeof useLiveQuery>[0], key: string): T[] {
  const live = useLiveQuery(query, [key]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initial = useMemo(() => query.all(), [key]);
  return live.updatedAt ? (live.data as T[]) : initial;
}

/** Live, non-deleted entries matching filter, newest first. Re-renders on any table change. */
export function useLiveEntries(filter?: EntryFilter, limit?: number) {
  const { db } = useDb();
  const q = db.select().from(entries).where(entryFilterWhere(filter))
    .orderBy(desc(entries.occurredAt), desc(entries.createdAt));
  return useLive(limit ? q.limit(limit) : q, filterKey(filter, limit));
}

/** All categories incl. hidden (rows need names for old entries); filter hidden in pickers. */
export function useLiveCategories() {
  const { db } = useDb();
  return useLive(
    db.select().from(categories).where(isNull(categories.deletedAt)).orderBy(asc(categories.sortOrder), asc(categories.name)),
    'categories',
  );
}

/** Including soft-deleted rows: reports must still name categories that were removed elsewhere. */
export function useLiveCategoriesWithDeleted() {
  const { db } = useDb();
  return useLive(db.select().from(categories), 'categoriesWithDeleted');
}

export function useLivePaymentModes() {
  const { db } = useDb();
  return useLive(
    db.select().from(paymentModes).where(isNull(paymentModes.deletedAt)).orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name)),
    'paymentModes',
  );
}

export function useLiveFavorites() {
  const { db } = useDb();
  return useLive(
    db.select().from(favorites).where(isNull(favorites.deletedAt)).orderBy(asc(favorites.sortOrder), asc(favorites.createdAt)),
    'favorites',
  );
}

/** The user's settings row (created during startup, so always present). */
export function useLiveSettings(): Settings {
  const { db, userId } = useDb();
  return useLive(db.select().from(settings).where(eq(settings.userId, userId)), 'settings')[0];
}

export function useLiveBudgets() {
  const { db } = useDb();
  return useLive(db.select().from(budgets).where(isNull(budgets.deletedAt)).orderBy(asc(budgets.createdAt)), 'budgets');
}

export const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
