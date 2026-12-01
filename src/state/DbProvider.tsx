import { asc, desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { migrateDb, openDb } from '../db/client';
import { entryFilterWhere, type EntryFilter } from '../db/repo/entries';
import { transferFilterWhere, type TransferFilter } from '../db/repo/transfers';
import { getSettings } from '../db/repo/settings';
import { budgets, categories, entries, favorites, paymentModes, profile, settings, transfers, type Profile, type Settings } from '../db/schema';
import { profileComplete } from '../db/repo/profile';
import { signInEnabled } from '../auth/config';
import { seedPresets } from '../db/seed';
import { purgeUserRows } from '../db/wipe';
import { loadIdentity, type Identity } from '../auth/identity';
import { secureStore } from '../auth/secureStore';

type ExpoDb = ReturnType<typeof openDb>;

// Web: the sync API throws until the SQLite worker has loaded, so open lazily after awaiting it once.
let db: ExpoDb;
const dbReady = (Platform.OS === 'web' ? openDatabaseAsync('hisaab.db').then(() => {}) : Promise.resolve()).then(() => {
  db = openDb();
});
type Ctx = {
  db: ExpoDb;
  userId: string;
  identity: Identity;
  /** Unmounts the app behind the splash, runs work (e.g. wipe + forget identity), then starts fresh. */
  restart: (work: () => Promise<void>) => Promise<void>;
};
const DbContext = createContext<Ctx | null>(null);

/** Loads the identity, runs migrations + preset seed, then renders children. Until then nothing (splash stays up). */
export function DbProvider({ children, onReady }: { children: ReactNode; onReady?: () => void }) {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const restarted = useRef(false);
  const start = useCallback(() => {
    Promise.all([loadIdentity(secureStore), dbReady.then(() => migrateDb(db))])
      .then(([id]) => {
        purgeUserRows(db, 'local'); // pre-sync dev builds wrote rows as 'local'; they can never sync
        seedPresets(db, id.userId);
        getSettings(db, id.userId); // default row exists before the first frame reads it
        return id;
      })
      .then(setIdentity, setError);
  }, []);
  useEffect(start, [start]);
  useEffect(() => {
    if (!identity) return;
    onReady?.();
    if (restarted.current) {
      restarted.current = false;
      SplashScreen.hideAsync(); // RootLayout only hides it on the first start
    }
  }, [identity, onReady]);
  const restart = useCallback(async (work: () => Promise<void>) => {
    await SplashScreen.preventAutoHideAsync();
    restarted.current = true;
    setIdentity(null); // no screen renders while its rows disappear
    try {
      await work();
    } finally {
      start();
    }
  }, [start]);
  const value = useMemo(() => identity && { db, userId: identity.userId, identity, restart }, [identity, restart]);
  if (error) {
    SplashScreen.hideAsync(); // otherwise the error screen stays hidden behind the splash
    throw error; // surfaces in expo-router's ErrorBoundary
  }
  if (!value) return null;
  return <DbContext.Provider value={value}>{children}</DbContext.Provider>;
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

/** Live, non-deleted transfers between pots (#19), newest first. */
export function useLiveTransfers(filter?: TransferFilter) {
  const { db } = useDb();
  const q = db.select().from(transfers).where(transferFilterWhere(filter)).orderBy(desc(transfers.occurredAt), desc(transfers.createdAt));
  return useLive(q, `transfers:${JSON.stringify(filter ?? {})}`);
}

/** Live categories for pickers and lists. Entry rows use the WithDeleted variant so old entries keep names (#19). */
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
  return useLive(db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)), 'categoriesWithDeleted');
}

/** Including soft-deleted modes: old entries still belong to a pot (#19). */
export function useLivePaymentModesWithDeleted() {
  const { db } = useDb();
  return useLive(db.select().from(paymentModes).orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name)), 'paymentModesWithDeleted');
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

/** The signed-in user's saved profile, or undefined before onboarding saves it. */
export function useLiveProfile(): Profile | undefined {
  const { db, userId } = useDb();
  return useLive(db.select().from(profile).where(eq(profile.userId, userId)), 'profile')[0];
}

/** Onboarding still has steps: settings never finished, or (with sign-in on) not signed in / no name+email. */
export function useNeedsOnboarding(): boolean {
  const { identity } = useDb();
  const { onboarded } = useLiveSettings();
  const p = useLiveProfile();
  return !onboarded || (signInEnabled && (!identity.linked || !profileComplete(p)));
}
