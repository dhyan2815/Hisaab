import { timedFetch } from '../lib/timedFetch';
import { camelRow } from '../sync/remote';
import { getProfile, restoreProfile } from '../db/repo/profile';
import { restoreSettings } from '../db/repo/settings';
import type { AppDb } from '../db/types';
import { wipeLocal } from './accountActions';
import { authHeader, saveIdentity, type Identity, type KeyStore } from './identity';

export type ServerProfile = { name: string | null; email: string | null; phone: string | null; confirmed: boolean };
/** settings: the account's row as the sync pull returns it (snake_case); absent from an older server. */
export type SignInResponse = { userId: string; token: string; profile: ServerProfile; settings?: Record<string, unknown> | null };

/**
 * Trades a Google ID token for this app's identity. The current (device) identity goes along so the
 * server can link its beta data to the account. Throws unless the server accepts.
 */
export async function exchangeGoogleToken(baseUrl: string, idToken: string, device: Identity, fetchFn: typeof fetch = timedFetch): Promise<SignInResponse> {
  const res = await fetchFn(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: authHeader(device) },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) throw new Error(`google sign-in failed: ${res.status}`);
  const body = await res.json();
  if (typeof body?.userId !== 'string' || !/^[0-9a-f]{64}$/.test(body?.token)) throw new Error('google sign-in: bad response');
  return body;
}

/**
 * What the device does with the server's answer. Same user id: the device identity was linked in place,
 * keep the data. Different: the account lives elsewhere (reinstall, second phone), so wipe local rows and
 * pull everything (the first-sync skeleton shows). A confirmed profile is restored; otherwise Google's
 * name/email become the onboarding draft.
 */
export function planSignIn(res: SignInResponse, current: Identity, google: { name: string; email: string }) {
  const p = res.profile;
  const identity: Identity = {
    userId: res.userId,
    token: res.token,
    linked: true,
    ...(!p.confirmed && { draft: { name: p.name ?? google.name, email: p.email ?? google.email } }),
  };
  return {
    identity,
    wipe: res.userId !== current.userId,
    restore: p.confirmed ? { name: p.name, email: p.email, phone: p.phone } : null,
    restoreSettings: res.settings ? camelRow(res.settings) : null,
  };
}

/** Carries out the plan on this device. Run it behind the splash (`restart`). */
export async function applySignIn(
  db: AppDb, current: Identity, plan: ReturnType<typeof planSignIn>, store: KeyStore, cancelNotifications: () => Promise<void>,
): Promise<void> {
  const { userId } = plan.identity;
  // The same account again, after another phone signed this one out: rows not backed up yet must survive.
  const again = !!current.linked && !plan.wipe;
  if (plan.wipe) await wipeLocal(db, cancelNotifications);
  await saveIdentity(store, plan.identity);
  if (plan.restore && !(again && getProfile(db, userId)?.dirty)) restoreProfile(db, userId, plan.restore);
  // Again: the sync brings the settings, and the newer edit wins.
  if (plan.restoreSettings && !again) restoreSettings(db, userId, plan.restoreSettings);
}
