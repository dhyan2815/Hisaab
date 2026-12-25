import { authHeader, loadIdentity, resetIdentity, signOutIdentity, type KeyStore } from '../../src/auth/identity';

const memStore = (): KeyStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => void data.set(k, v),
    del: async (k) => void data.delete(k),
  };
};

describe('identity', () => {
  it('is created once, offline, and stays stable', async () => {
    const s = memStore();
    const a = await loadIdentity(s);
    expect(a.userId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a.token).toMatch(/^[0-9a-f]{64}$/);
    expect(await loadIdentity(s)).toEqual(a);
  });

  it('two installs get different identities', async () => {
    const a = await loadIdentity(memStore());
    const b = await loadIdentity(memStore());
    expect(a.userId).not.toBe(b.userId);
    expect(a.token).not.toBe(b.token);
  });

  it('resetIdentity forgets it, so the next load makes a new one', async () => {
    const s = memStore();
    const a = await loadIdentity(s);
    await resetIdentity(s);
    expect((await loadIdentity(s)).userId).not.toBe(a.userId);
  });

  it('a corrupt stored value is replaced, not crashed on', async () => {
    const s = memStore();
    s.data.set('hisaab.identity', '{oops');
    expect((await loadIdentity(s)).token).toMatch(/^[0-9a-f]{64}$/);
  });

  it('formats the bearer header the server expects', () => {
    expect(authHeader({ userId: 'u', token: 't' })).toBe('Bearer u.t');
  });
});

test('signOutIdentity: a fresh identity that remembers why, until the next sign-in', async () => {
  const store = memStore();
  const before = await loadIdentity(store);
  await signOutIdentity(store);
  const after = await loadIdentity(store);
  expect(after.userId).not.toBe(before.userId);
  expect(after.token).not.toBe(before.token);
  expect(after).toMatchObject({ signedOutElsewhere: true });
  expect(after.linked).toBeUndefined();
});
