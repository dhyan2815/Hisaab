import * as Notifications from 'expo-notifications';
import type { AppDb } from '../db/types';
import { API_URL } from './config';
import { googleIdToken, googleSignOut } from './googleClient';
import { applySignIn, exchangeGoogleToken, planSignIn } from './googleSignIn';
import type { Identity } from './identity';
import { secureStore } from './secureStore';

/**
 * Google's picker → our server → this device, behind the splash. False when cancelled; throws when it fails.
 * `confirmOther`: asked before a signed-out phone moves to a different account, which clears what is waiting on it.
 */
export async function signIn(
  { db, identity, restart }: { db: AppDb; identity: Identity; restart: (work: () => Promise<void>) => Promise<void> },
  confirmOther?: () => Promise<boolean>,
): Promise<boolean> {
  const google = await googleIdToken();
  if (!google) return false;
  const plan = planSignIn(await exchangeGoogleToken(API_URL!, google.idToken, identity), identity, google);
  if (plan.wipe && confirmOther && !(await confirmOther())) {
    await googleSignOut(); // so the picker offers the right account next time
    return false;
  }
  await restart(() => applySignIn(db, identity, plan, secureStore, () => Notifications.cancelAllScheduledNotificationsAsync()));
  return true;
}
