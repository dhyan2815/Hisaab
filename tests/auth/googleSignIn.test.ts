import { exchangeGoogleToken, planSignIn, type SignInResponse } from '../../src/auth/googleSignIn';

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
