import { nudgeCache, nudgeLog, profile, syncState } from '../db/schema';
import type { AppDb } from '../db/types';
import { SignedOut } from '../sync/remote';
import { TABLES } from '../sync/sync';

/** Deletes every local row (incl. sync cursors and the profile) and every scheduled notification. */
export async function wipeLocal(db: AppDb, cancelNotifications: () => Promise<void>): Promise<void> {
  db.transaction((tx) => {
    for (const t of Object.values(TABLES)) tx.delete(t).run();
    tx.delete(syncState).run();
    tx.delete(profile).run();
    tx.delete(nudgeLog).run();
    tx.delete(nudgeCache).run();
  });
  await cancelNotifications();
}

/** signedOut: another phone took over the account, so this one must sign in again first. */
export type DeleteResult = { ok: true } | { ok: false; reason: 'offline' | 'failed' | 'signedOut' };

/**
 * Server first: if it fails, nothing local is lost and the user can retry. Only after the server
 * confirms is the device wiped and the identity forgotten (the next start makes a fresh one).
 */
export async function deleteAllMyData(deps: {
  isOnline: () => Promise<boolean>;
  deleteRemote: () => Promise<void>;
  /** wipeLocal + forget the identity (the app restarts with a fresh one). */
  wipeAndForget: () => Promise<void>;
}): Promise<DeleteResult> {
  if (!(await deps.isOnline())) return { ok: false, reason: 'offline' };
  try {
    await deps.deleteRemote();
  } catch (e) {
    console.warn('delete account failed', e);
    return { ok: false, reason: e instanceof SignedOut ? 'signedOut' : 'failed' };
  }
  await deps.wipeAndForget();
  return { ok: true };
}

export type SignOutResult = { ok: true } | { ok: false; reason: 'offline' | 'failed' | 'signedOut'; unsynced?: number };

/**
 * Sign out: back up first, then wipe the device and forget the identity; the app restarts at Sign in.
 * Offline is blocked only when rows would be lost (`unsynced` > 0), and the count says how many.
 * Rows that appear during the final sync also block the wipe, so nothing unsynced is ever cleared.
 */
export async function signOut(deps: {
  isOnline: () => Promise<boolean>;
  /** Rows not yet backed up. */
  unsynced: () => number;
  flush: () => Promise<void>;
  wipeAndForget: () => Promise<void>;
  /**
   * Makes the server refuse the old token. Last, and a failure is only logged: cancelled before the wipe, a wipe that
   * fails would leave a signed-in phone that can neither back up nor sign out.
   */
  cancelToken: () => Promise<void>;
}): Promise<SignOutResult> {
  if (!(await deps.isOnline())) {
    const unsynced = deps.unsynced();
    if (unsynced > 0) return { ok: false, reason: 'offline', unsynced };
    await deps.wipeAndForget();
    return { ok: true };
  }
  try {
    await deps.flush();
  } catch (e) {
    console.warn('sign out backup failed', e);
    if (!(e instanceof SignedOut)) return { ok: false, reason: 'failed' };
    if (deps.unsynced() > 0) return { ok: false, reason: 'signedOut' };
    // Another phone took over and nothing is waiting here: there is nothing to back up.
  }
  const left = deps.unsynced();
  if (left > 0) return { ok: false, reason: 'failed', unsynced: left };
  await deps.wipeAndForget();
  await deps.cancelToken().catch((e) => console.warn('cancel token failed', e));
  return { ok: true };
}

/**
 * Another phone signed in with this account (one phone at a time), so the server refuses this one. Everything backed
 * up: sign out here too. Rows still waiting exist only on this phone, so keep them and ask to sign in again.
 */
export async function signedOutElsewhere(deps: {
  unsynced: () => number;
  ask: () => void;
  restart: (work: () => Promise<void>) => Promise<void>;
  wipeAndForget: () => Promise<void>;
}): Promise<void> {
  if (deps.unsynced() > 0) return deps.ask();
  await deps.restart(async () => {
    if (deps.unsynced() > 0) return; // saved while the screens were closing; the restart's own sync asks
    await deps.wipeAndForget();
  });
}
