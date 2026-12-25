/**
 * @jest-environment node
 */
// #16: Google ID token check, account resolution (new / same / linked beta identity), profile, RLS.
import { generateKeyPairSync, sign, type KeyObject } from 'crypto';
import { parseProfile, signInWithGoogle, updateProfile } from '../../server/lib/account';
import { verifyGoogleIdToken } from '../../server/lib/google';
import { authenticate, BadRequest, deleteAccount, pullRows, pushRows, signOut } from '../../server/lib/sync';
import { tx, usePostgres } from './pg';

const AUD = 'web-client.apps.googleusercontent.com';
const NOW = Date.parse('2026-11-29T10:00:00Z');
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = async (kid: string) => (kid === 'k1' ? publicKey : null);
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
function idToken(over: Record<string, unknown> = {}, key: KeyObject = privateKey, header: object = { alg: 'RS256', kid: 'k1' }) {
  const body = {
    iss: 'https://accounts.google.com', aud: AUD, sub: 'g-123', email: 'asha@example.com', email_verified: true,
    name: 'Asha Patel', exp: NOW / 1000 + 600, ...over,
  };
  const head = `${b64(header)}.${b64(body)}`;
  return `${head}.${sign('RSA-SHA256', Buffer.from(head), key).toString('base64url')}`;
}
const verify = (t: string) => verifyGoogleIdToken(t, AUD, keys, NOW);

describe('verifyGoogleIdToken', () => {
  it('returns sub, email and name for a valid token', async () => {
    expect(await verify(idToken())).toEqual({ sub: 'g-123', email: 'asha@example.com', name: 'Asha Patel' });
    expect(await verify(idToken({ aud: ['x', AUD], iss: 'accounts.google.com' }))).not.toBeNull();
  });
  it.each([
    ['wrong aud', idToken({ aud: 'someone-else' })],
    ['wrong iss', idToken({ iss: 'https://evil.example' })],
    ['expired', idToken({ exp: NOW / 1000 - 1 })],
    ['unverified email', idToken({ email_verified: false })],
    ['signed by another key', idToken({}, other.privateKey)],
    ['unknown kid', idToken({}, privateKey, { alg: 'RS256', kid: 'k9' })],
    ['alg none', idToken({}, privateKey, { alg: 'none', kid: 'k1' })],
    ['tampered payload', (() => { const [h, , s] = idToken().split('.'); return `${h}.${b64({ sub: 'g-evil' })}.${s}`; })()],
    ['garbage', 'not.a.jwt'],
    ['empty', ''],
  ])('rejects %s', async (_, t) => {
    expect(await verify(t)).toBeNull();
  });
});

describe('parseProfile', () => {
  it('trims and keeps only given fields', () => {
    expect(parseProfile({ name: '  Asha ' })).toEqual({ name: 'Asha' });
    expect(parseProfile({ phone: null, email: 'a@b.co' })).toEqual({ phone: null, email: 'a@b.co' });
    expect(parseProfile({ phone: '+919876543210' })).toEqual({ phone: '+919876543210' });
  });
  it.each([
    [{}], [null], [{ name: '' }], [{ name: 'x'.repeat(61) }], [{ email: 'nope' }], [{ email: 'a b@c.d' }],
    [{ phone: '9876543210' }], [{ phone: '+91987654321' }], [{ phone: '+1 5550100' }], [{ name: 5 }],
  ])('rejects %j', (body) => {
    expect(() => parseProfile(body)).toThrow(BadRequest);
  });
});

describe('sign-in against Postgres', () => {
  usePostgres();
  const google = { sub: 'g-123', email: 'asha@example.com', name: 'Asha Patel' };
  const DEV = '11111111-1111-4111-8111-111111111111';
  const devAuth = `Bearer ${DEV}.${'a'.repeat(64)}`;
  const bearer = (s: { userId: string; token: string }) => `Bearer ${s.userId}.${s.token}`;
  const ts = '2026-11-28T08:00:00.000Z';
  const entry = (id: string, userId: string) => ({
    id, user_id: userId, created_at: ts, updated_at: ts, deleted_at: null, type: 'expense', amount_rupees: 5000, occurred_at: ts,
    occurred_date: '2026-11-28', category_id: '33333333-3333-4333-8333-333333333333', payment_mode_id: '44444444-4444-4444-8444-444444444444', note: null,
  });

  it('first sign-in creates an account; the same Google account returns the same user with a new token', async () => {
    const a = await signInWithGoogle(tx, google, null);
    expect(a.profile).toEqual({ name: 'Asha Patel', email: 'asha@example.com', phone: null, confirmed: false });
    expect(await authenticate(tx, bearer(a))).toBe(a.userId);
    const b = await signInWithGoogle(tx, google, null);
    expect(b.userId).toBe(a.userId);
    expect(b.token).not.toBe(a.token);
    expect(await authenticate(tx, bearer(b))).toBe(a.userId);
    expect(await authenticate(tx, bearer(a))).toBeNull(); // rotated
  });

  it('returns the account settings with sign-in (null for a new user), so onboarding can be skipped', async () => {
    const a = await signInWithGoogle(tx, google, null);
    expect(a.settings).toBeNull();
    const row = {
      id: '66666666-6666-4666-8666-666666666666', user_id: a.userId, created_at: ts, updated_at: ts, deleted_at: null,
      language: 'gu', theme: 'dark', balance_enabled: 1, opening_balance_rupees: 5000, balance_start_date: '2026-11-01',
      reminder_enabled: 1, reminder_time: '22:00', summary_enabled: 1, onboarded: 1, pots_enabled: 1,
      cash_opening_rupees: 100, cash_start_date: '2026-11-01', online_opening_rupees: 200, online_start_date: '2026-11-01', hidden_notes: null,
    };
    await pushRows(tx, a.userId, 'settings', [row]);
    const b = await signInWithGoogle(tx, google, null);
    expect(b.settings).toEqual(row);
    expect(b.settings).toEqual((await pullRows(tx, a.userId, 'settings', null)).rows[0]);
  });

  it('links an unlinked device identity in place, keeping its rows', async () => {
    expect(await authenticate(tx, devAuth)).toBe(DEV);
    await pushRows(tx, DEV, 'entries', [entry('55555555-5555-4555-8555-555555555555', DEV)]);
    const s = await signInWithGoogle(tx, google, devAuth);
    expect(s.userId).toBe(DEV);
    expect((await pullRows(tx, DEV, 'entries', null)).rows).toHaveLength(1);
    // A reinstall (new device identity) signing in gets the linked account back.
    const again = await signInWithGoogle(tx, google, `Bearer 22222222-2222-4222-8222-222222222222.${'b'.repeat(64)}`);
    expect(again.userId).toBe(DEV);
  });

  it('does not link a device identity whose token is wrong', async () => {
    await authenticate(tx, devAuth);
    const s = await signInWithGoogle(tx, google, `Bearer ${DEV}.${'f'.repeat(64)}`);
    expect(s.userId).not.toBe(DEV);
  });

  it('never re-links a device already linked to another Google account', async () => {
    await authenticate(tx, devAuth);
    await signInWithGoogle(tx, google, devAuth);
    const other = await signInWithGoogle(tx, { sub: 'g-999', email: 'b@example.com', name: '' }, devAuth);
    expect(other.userId).not.toBe(DEV);
    expect(other.profile.name).toBeNull();
  });

  it('updates the profile and returns it; RLS keeps users apart', async () => {
    const a = await signInWithGoogle(tx, google, null);
    const b = await signInWithGoogle(tx, { sub: 'g-2', email: 'b@example.com', name: 'Bina' }, null);
    expect(await updateProfile(tx, a.userId, { name: 'Asha P', phone: '+919876543210' }))
      .toEqual({ name: 'Asha P', email: 'asha@example.com', phone: '+919876543210' });
    expect(await updateProfile(tx, a.userId, { phone: null })).toMatchObject({ phone: null });
    expect((await signInWithGoogle(tx, google, null)).profile).toEqual({ name: 'Asha P', email: 'asha@example.com', phone: null, confirmed: true });
    // B's session can't read or touch A's row.
    const rows = await tx([
      { sql: "select set_config('app.user_id', $1, true)", params: [b.userId] },
      { sql: 'set local role hisaab_app' },
      { sql: 'select id from app_users' },
      { sql: "update app_users set name = 'x' where id = $1 returning id", params: [a.userId] },
    ]);
    expect(rows[2]).toEqual([{ id: b.userId }]);
    expect(rows[3]).toEqual([]);
  });

  it('sign out cancels only the token that asked, and the next sign-in gets the same account back (#101)', async () => {
    const old = await signInWithGoogle(tx, google, null);
    const now = await signInWithGoogle(tx, google, null); // a newer sign-in, e.g. on another phone
    await signOut(tx, old.userId, bearer(old)); // a late sign-out must not end the newer one
    expect(await authenticate(tx, bearer(now))).toBe(now.userId);
    await signOut(tx, now.userId, bearer(now));
    expect(await authenticate(tx, bearer(now))).toBeNull();
    const again = await signInWithGoogle(tx, google, null);
    expect(again.userId).toBe(now.userId);
    expect(await authenticate(tx, bearer(again))).toBe(now.userId);
  });

  it('sign out leaves a device identity alone: without Google nobody could get back in (#101)', async () => {
    await authenticate(tx, devAuth);
    await signOut(tx, DEV, devAuth);
    expect(await authenticate(tx, devAuth)).toBe(DEV);
  });

  it('deleting all data removes the account row, so the Google account starts fresh', async () => {
    const a = await signInWithGoogle(tx, google, null);
    await deleteAccount(tx, a.userId);
    const again = await signInWithGoogle(tx, google, null);
    expect(again.userId).not.toBe(a.userId);
  });
});
