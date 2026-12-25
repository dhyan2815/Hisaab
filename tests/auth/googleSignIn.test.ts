import { applySignIn, exchangeGoogleToken, planSignIn, type SignInResponse } from '../../src/auth/googleSignIn';
import { loadIdentity } from '../../src/auth/identity';
import { createEntry } from '../../src/db/repo/entries';
import { getProfile, restoreProfile, saveProfile } from '../../src/db/repo/profile';
import { getSettings, updateSettings } from '../../src/db/repo/settings';
import { entries } from '../../src/db/schema';
import { createTestDb } from '../db/testDb';

const device = { userId: 'dev-1', token: 'a'.repeat(64) };
const google = { name: 'Asha Patel', email: 'asha@example.com' };
const res = (over: Partial<SignInResponse> = {}, confirmed = false): SignInResponse => ({
  userId: 'dev-1', token: 'b'.repeat(64), profile: { name: 'Asha Patel', email: 'asha@example.com', phone: null, confirmed }, ...over,
});

describe('exchangeGoogleToken', () => {
  const fetchReturning = (status: number, body: unknown) => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fn = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(body), { status });
    }) as unknown as typeof fetch;
    return { fn, calls };
  };

  it('posts the ID token with the device identity, so the server can link its data', async () => {
    const f = fetchReturning(200, res());
    expect(await exchangeGoogleToken('https://api', 'id.tok.en', device, f.fn)).toEqual(res());
    expect(f.calls[0].url).toBe('https://api/api/auth/google');
    expect((f.calls[0].init.headers as Record<string, string>).authorization).toBe(`Bearer dev-1.${device.token}`);
    expect(JSON.parse(f.calls[0].init.body as string)).toEqual({ idToken: 'id.tok.en' });
  });

  it('throws on a rejected token or a malformed answer', async () => {
    await expect(exchangeGoogleToken('https://api', 'x', device, fetchReturning(401, { error: 'unauthorized' }).fn)).rejects.toThrow('401');
    await expect(exchangeGoogleToken('https://api', 'x', device, fetchReturning(200, { userId: 'u', token: 'short' }).fn)).rejects.toThrow();
  });
});

describe('planSignIn', () => {
  it('same user (device identity linked in place): keep data, new token, Google name/email as the draft', () => {
    expect(planSignIn(res(), device, google)).toEqual({
      identity: { userId: 'dev-1', token: 'b'.repeat(64), linked: true, draft: google },
      wipe: false,
      restore: null,
      restoreSettings: null,
    });
  });

  it('account lives elsewhere (reinstall / second phone): wipe and switch', () => {
    expect(planSignIn(res({ userId: 'acct-9' }), device, google).wipe).toBe(true);
  });

  it('a confirmed profile is restored as saved, with no draft (skips the profile steps)', () => {
    const p = planSignIn(res({ userId: 'acct-9', profile: { name: 'Asha P', email: 'asha@example.com', phone: '+919876543210', confirmed: true } }), device, google);
    expect(p.identity.draft).toBeUndefined();
    expect(p.restore).toEqual({ name: 'Asha P', email: 'asha@example.com', phone: '+919876543210' });
  });

  it('passes the server settings through camelCased; null when the server sends none (old server, new user)', () => {
    const s = { id: 's', user_id: 'acct-9', updated_at: 't', onboarded: 1, reminder_time: '22:00', opening_balance_rupees: 5000 };
    expect(planSignIn(res({ userId: 'acct-9', settings: s }), device, google).restoreSettings)
      .toEqual({ id: 's', userId: 'acct-9', updatedAt: 't', onboarded: 1, reminderTime: '22:00', openingBalanceRupees: 5000 });
    expect(planSignIn(res({ settings: null }), device, google).restoreSettings).toBeNull();
    expect(planSignIn(res(), device, google).restoreSettings).toBeNull();
  });

  it('falls back to Google when the server has no name', () => {
    const p = planSignIn(res({ profile: { name: null, email: 'asha@example.com', phone: null, confirmed: false } }), device, google);
    expect(p.identity.draft).toEqual(google);
  });
});

describe('applySignIn', () => {
  const U = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const linked = { userId: U, token: 'a'.repeat(64), linked: true };
  const server = (userId: string) => res({
    userId,
    profile: { name: 'From server', email: 'asha@example.com', phone: null, confirmed: true },
    settings: { language: 'en', theme: 'light', onboarded: 1, created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z' },
  });
  const setup = () => {
    const db = createTestDb();
    getSettings(db, U);
    updateSettings(db, U, { language: 'gu' });
    createEntry(db, U, { type: 'expense', amountRupees: 100, occurredAt: new Date(), categoryId: 'c', paymentModeId: 'm' });
    const kept = new Map<string, string>();
    const store = { get: async (k: string) => kept.get(k) ?? null, set: async (k: string, v: string) => void kept.set(k, v), del: async () => {} };
    const cancel = jest.fn(async () => {});
    const apply = (current: Parameters<typeof planSignIn>[1], r: SignInResponse) => applySignIn(db, current, planSignIn(r, current, google), store, cancel);
    return { db, store, cancel, apply };
  };

  it('signing in again on a phone that was signed out keeps every unsynced change', async () => {
    const { db, store, cancel, apply } = setup();
    saveProfile(db, U, { name: 'Edited here', email: 'asha@example.com' });
    await apply(linked, server(U));
    expect(db.select().from(entries).all()).toMatchObject([{ amountRupees: 100, dirty: 1 }]);
    expect(getSettings(db, U)).toMatchObject({ language: 'gu', dirty: 1 });
    expect(getProfile(db, U)).toMatchObject({ name: 'Edited here', dirty: 1 });
    expect(await loadIdentity(store)).toMatchObject({ userId: U, token: 'b'.repeat(64), linked: true });
    expect(cancel).not.toHaveBeenCalled();
  });

  it('signing in again takes a profile changed on the other phone when this one has no edit', async () => {
    const { db, apply } = setup();
    restoreProfile(db, U, { name: 'Old', email: 'asha@example.com' });
    await apply(linked, server(U));
    expect(getProfile(db, U)).toMatchObject({ name: 'From server', dirty: 0 });
  });

  it('another account: wipes this one first, then restores that one', async () => {
    const V = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const { db, cancel, apply } = setup();
    await apply(linked, server(V));
    expect(db.select().from(entries).all()).toEqual([]);
    expect(getProfile(db, U)).toBeUndefined();
    expect(getSettings(db, V)).toMatchObject({ theme: 'light', onboarded: 1 });
    expect(cancel).toHaveBeenCalled();
  });
});
