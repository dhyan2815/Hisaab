import NetInfo from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { AppDb } from '../db/types';
import { registerAfterWrite } from '../events/afterEntryWrite';
import { isFirstPull, makeRunner, syncOnce, type Remote } from './sync';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';
type SyncState = { status: SyncStatus; lastSyncedAt: string | null; firstPull: boolean };

let state: SyncState = { status: 'idle', lastSyncedAt: null, firstPull: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<SyncState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

let run: (() => Promise<void>) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const DEBOUNCE_MS = 2000;

/**
 * Starts background sync: soon after launch, on foreground/background, on reconnect, and 2 s after writes.
 * Never blocks the UI; failures only change the status. `afterSync` runs after each attempt, also a failed one,
 * which may have stored some rows. Returns a stop function.
 */
export function startSync(db: AppDb, remote: Remote, afterSync?: () => Promise<void>): () => void {
  run = makeRunner(async () => {
    if ((await NetInfo.fetch()).isConnected === false) return set({ status: 'offline' });
    set({ status: 'syncing', firstPull: isFirstPull(db) });
    try {
      await syncOnce(db, remote);
      set({ status: 'idle', lastSyncedAt: new Date().toISOString(), firstPull: false });
    } catch (e) {
      console.warn('sync failed', e);
      set({ status: 'error', firstPull: false });
    }
    await afterSync?.().catch((e) => console.warn('after-sync work failed', e));
  });
  // An empty device shows the skeleton until this lands; otherwise it can wait until the app has settled.
  if (isFirstPull(db)) void run();
  else requestSync();
  // 'background' too: settings/category edits don't go through afterEntryWrite, so leaving the app flushes them.
  const app = AppState.addEventListener('change', (s) => (s === 'active' || s === 'background') && void run?.());
  let online = true;
  const offNet = NetInfo.addEventListener((s) => {
    const now = s.isConnected !== false;
    if (now && !online) void run?.();
    if (!now) set({ status: 'offline' });
    online = now;
  });
  const offHook = registerAfterWrite(() => requestSync());
  return () => {
    app.remove();
    offNet();
    offHook();
    clearTimeout(timer);
    run = null;
  };
}

/** Debounced: a burst of writes becomes one sync. */
export function requestSync(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void run?.(), DEBOUNCE_MS);
}

/** Runs a sync now and waits for it (sign-out / delete account). */
export const syncNow = (): Promise<void> => run?.() ?? Promise.resolve();

export const useSync = (): SyncState => useSyncExternalStore(subscribe, () => state);

/** Home/Calendar/Reports show the skeleton only during the first pull on an empty device. */
export function useShowSkeleton(): boolean {
  // Just the answer, so a page doesn't re-render each time a sync starts and ends.
  return useSyncExternalStore(subscribe, () => state.status === 'syncing' && state.firstPull);
}
