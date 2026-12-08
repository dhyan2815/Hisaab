import { nudgeCache, nudgeLog, profile, syncState } from '../db/schema';
import type { AppDb } from '../db/types';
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

export type DeleteResult = { ok: true } | { ok: false; reason: 'offline' | 'failed' };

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
    return { ok: false, reason: 'failed' };
  }
  await deps.wipeAndForget();
  return { ok: true };
}

/**
 * Sign out: back up first (a final sync must succeed, or nothing is wiped and the user can retry),
 * then wipe the device and forget the identity; the app restarts at Sign in.
 */
export const signOut = (deps: { isOnline: () => Promise<boolean>; flush: () => Promise<void>; wipeAndForget: () => Promise<void> }) =>
  deleteAllMyData({ isOnline: deps.isOnline, deleteRemote: deps.flush, wipeAndForget: deps.wipeAndForget });
