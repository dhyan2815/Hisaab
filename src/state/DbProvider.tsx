import { asc, desc, eq, isNull } from 'drizzle-orm';
import * as SplashScreen from 'expo-splash-screen';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { migrateDb, openDb } from '../db/client';
import { entryDaySums, entryFilterWhere, entrySums, type EntryFilter } from '../db/repo/entries';
import { getSettings } from '../db/repo/settings';
import { budgets, categories, entries, paymentModes, profile, settings, type Profile, type Settings } from '../db/schema';
import { profileComplete } from '../db/repo/profile';
import { signInEnabled } from '../auth/config';
import { seedPresets } from '../db/seed';
import { purgeUserRows } from '../db/wipe';
import { loadIdentity, type Identity } from '../auth/identity';
import { secureStore } from '../auth/secureStore';
import { resetLive, useLive } from './live';

type ExpoDb = ReturnType<typeof openDb>;

// Web: the sync API throws until the SQLite worker has loaded, so open lazily after awaiting it once.
let db: ExpoDb;
// require, not import: release builds for Android and iOS drop this branch and the file with it.
const dbReady = (Platform.OS === 'web' ? (require('../db/openWeb') as typeof import('../db/openWeb')).openWeb() : Promise.resolve()).then(() => {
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
        resetLive(); // after a restart: nothing cached for the previous user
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

/** Live, non-deleted entries matching filter, newest first. Re-renders on any table change. */
export function useLiveEntries(filter?: EntryFilter, limit?: number) {
  const { db } = useDb();
  return useLive(() => {
    const q = db.select().from(entries).where(entryFilterWhere(filter))
      .orderBy(desc(entries.occurredAt), desc(entries.createdAt));
    return limit ? q.limit(limit) : q;
  }, filterKey(filter, limit));
}

/** A filter that matches nothing, for a query a screen doesn't need right now. */
export const NO_ENTRIES: EntryFilter = { from: '9999-12-31' };

/**
 * A long list read in pages of about `want` entries (null = all of it). A page always finishes the last day it
 * reaches, so day totals and groups are never cut in half; `cut` is that day, undefined when nothing older is left.
 */
export function usePagedEntries(filter: EntryFilter, want: number | null) {
  // One extra row tells whether anything older exists.
  const head = useLiveEntries(filter, want === null ? undefined : want + 1);
  const cut = want !== null && head.length > want ? head[want - 1].occurredDate : undefined;
  const fullDays = useLiveEntries(cut ? { ...filter, from: cut } : NO_ENTRIES);
  return { rows: cut ? fullDays : head, cut };
}

/** Live totals per type and payment mode of the entries matching filter: a few rows, however long the history. */
export function useLiveSums(filter: EntryFilter) {
  const { db } = useDb();
  return useLive(() => entrySums(db, filter), `sums${filterKey(filter)}`);
}

/** Live totals per IST day and type of the entries matching filter. */
export function useLiveDaySums(filter: EntryFilter) {
  const { db } = useDb();
  return useLive(() => entryDaySums(db, filter), `days${filterKey(filter)}`);
}

/** Live categories for pickers and lists. Entry rows use the WithDeleted variant so old entries keep names (#19). */
export function useLiveCategories() {
  const { db } = useDb();
  return useLive(
    () => db.select().from(categories).where(isNull(categories.deletedAt)).orderBy(asc(categories.sortOrder), asc(categories.name)),
    'categories',
  );
}

/** Including soft-deleted rows: reports must still name categories that were removed elsewhere. */
export function useLiveCategoriesWithDeleted() {
  const { db } = useDb();
  return useLive(() => db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)), 'categoriesWithDeleted');
}

/** Including soft-deleted modes: old entries still belong to a pot (#19). */
export function useLivePaymentModesWithDeleted() {
  const { db } = useDb();
  return useLive(() => db.select().from(paymentModes).orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name)), 'paymentModesWithDeleted');
}

export function useLivePaymentModes() {
  const { db } = useDb();
  return useLive(
    () => db.select().from(paymentModes).where(isNull(paymentModes.deletedAt)).orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name)),
    'paymentModes',
  );
}

/** The user's settings row (created during startup, so always present). */
export function useLiveSettings(): Settings {
  const { db, userId } = useDb();
  return useLive(() => db.select().from(settings).where(eq(settings.userId, userId)), `settings:${userId}`)[0];
}

export function useLiveBudgets() {
  const { db } = useDb();
  return useLive(() => db.select().from(budgets).where(isNull(budgets.deletedAt)).orderBy(asc(budgets.createdAt)), 'budgets');
}

export const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));

/** byId, rebuilt only when the rows change. */
export const useById = <T extends { id: string }>(rows: T[]) => useMemo(() => byId(rows), [rows]);

/** The signed-in user's saved profile, or undefined before onboarding saves it. */
export function useLiveProfile(): Profile | undefined {
  const { db, userId } = useDb();
  return useLive(() => db.select().from(profile).where(eq(profile.userId, userId)), `profile:${userId}`)[0];
}

/** Onboarding still has steps: settings never finished, or (with sign-in on) not signed in / no name+email. */
export function useNeedsOnboarding(): boolean {
  const { identity } = useDb();
  const { onboarded } = useLiveSettings();
  const p = useLiveProfile();
  return !onboarded || (signInEnabled && (!identity.linked || !profileComplete(p)));
}
