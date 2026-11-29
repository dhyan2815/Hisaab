import { newId } from '../lib/ids';

/**
 * This install's cloud identity. The app makes one on first launch, offline, and the server claims it
 * on the first sync. Google sign-in (#16) replaces it with the account's user id + a fresh token and
 * sets `linked`. `draft` is Google's name/email, shown prefilled until onboarding saves the profile.
 */
export type Identity = { userId: string; token: string; linked?: boolean; draft?: { name: string; email: string } };
export type KeyStore = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
};

const KEY = 'hisaab.identity';

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');

function parse(raw: string | null): Identity | null {
  try {
    const v = raw && JSON.parse(raw);
    return typeof v?.userId === 'string' && /^[0-9a-f]{64}$/.test(v?.token) ? v : null;
  } catch {
    return null;
  }
}

export async function loadIdentity(store: KeyStore): Promise<Identity> {
  const existing = parse(await store.get(KEY));
  if (existing) return existing;
  const fresh = { userId: newId(), token: randomHex(32) };
  await store.set(KEY, JSON.stringify(fresh));
  return fresh;
}

export const resetIdentity = (store: KeyStore) => store.del(KEY);

export const saveIdentity = (store: KeyStore, id: Identity) => store.set(KEY, JSON.stringify(id));

export const authHeader = (id: Identity) => `Bearer ${id.userId}.${id.token}`;
