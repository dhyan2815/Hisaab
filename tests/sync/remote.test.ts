import { cancelRemoteToken, deleteRemoteAccount, httpRemote, PULL_PAGE, SignedOut } from '../../src/sync/remote';
import { SYNCED_TABLES, type SyncedTable } from '../../src/sync/sync';

const id = { userId: 'u1', token: 'f'.repeat(64) };

const fakeFetch = (pages: unknown[]) => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(pages.shift() ?? { ok: true }), { status: 200 });
  };
  return { fn: fn as unknown as typeof fetch, calls };
};

test('push sends snake_case table + columns with the bearer header', async () => {
  const f = fakeFetch([]);
  await httpRemote('https://api', id, f.fn).push('paymentModes', [{ id: 'm', sortOrder: 2, presetKey: 'upi' }]);
  expect(f.calls[0].url).toBe('https://api/api/push');
  expect((f.calls[0].init.headers as Record<string, string>).authorization).toBe(`Bearer u1.${id.token}`);
  expect(JSON.parse(f.calls[0].init.body as string)).toEqual({ table: 'payment_modes', rows: [{ id: 'm', sort_order: 2, preset_key: 'upi' }] });
});

test('pull pages until a short page and camelCases rows', async () => {
  const full = Array.from({ length: PULL_PAGE }, (_, i) => ({ id: `e${i}`, amount_rupees: 1 }));
  const f = fakeFetch([{ rows: full, cursor: '1000' }, { rows: [{ id: 'last', budget_id: 'b' }], cursor: '1001' }]);
  const res = await httpRemote('https://api', id, f.fn).pull('budgetAlertsSent', '7');
  expect(f.calls.map((c) => c.url)).toEqual([
    'https://api/api/pull?table=budget_alerts_sent&since=7',
    'https://api/api/pull?table=budget_alerts_sent&since=1000',
  ]);
  expect(res.cursor).toBe('1001');
  expect(res.rows).toHaveLength(PULL_PAGE + 1);
  expect(res.rows[0]).toEqual({ id: 'e0', amountRupees: 1 });
  expect(res.rows[PULL_PAGE]).toEqual({ id: 'last', budgetId: 'b' });
});

test('a non-2xx response throws, so the round fails and nothing is marked clean', async () => {
  const fn = (async () => new Response('{}', { status: 401 })) as unknown as typeof fetch;
  await expect(httpRemote('https://api', id, fn).push('entries', [{ id: 'x' }])).rejects.toThrow('401');
});

test('deleteRemoteAccount sends an authorized DELETE and throws unless the server confirms', async () => {
  const f = fakeFetch([]);
  await deleteRemoteAccount('https://api', id, f.fn);
  expect(f.calls[0].url).toBe('https://api/api/account');
  expect(f.calls[0].init.method).toBe('DELETE');
  expect((f.calls[0].init.headers as Record<string, string>).authorization).toBe(`Bearer u1.${id.token}`);
  const fail = (async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
  await expect(deleteRemoteAccount('https://api', id, fail)).rejects.toThrow('500');
});

test('cancelRemoteToken sends an authorized POST and throws unless the server confirms', async () => {
  const f = fakeFetch([]);
  await cancelRemoteToken('https://api', id, f.fn);
  expect(f.calls[0].url).toBe('https://api/api/signout');
  expect(f.calls[0].init.method).toBe('POST');
  expect((f.calls[0].init.headers as Record<string, string>).authorization).toBe(`Bearer u1.${id.token}`);
  const old = (async () => new Response('', { status: 404 })) as unknown as typeof fetch;
  await expect(cancelRemoteToken('https://api', id, old)).rejects.toThrow('404');
});

test('pushProfile PATCHes /api/profile with the bearer header', async () => {
  const f = fakeFetch([]);
  await httpRemote('https://api', id, f.fn).pushProfile!({ name: 'Asha', phone: null });
  expect(f.calls[0].url).toBe('https://api/api/profile');
  expect(f.calls[0].init.method).toBe('PATCH');
  expect(JSON.parse(f.calls[0].init.body as string)).toEqual({ name: 'Asha', phone: null });
});

describe('SignedOut', () => {
  const answer = (status: number, body: string) => (async () => new Response(body, { status })) as unknown as typeof fetch;
  const push = (f: typeof fetch) => httpRemote('https://api', id, f).push('entries', [{ id: 'x' }]);

  test("our API's own 401 means this phone was signed out", async () => {
    const f = answer(401, '{"error":"unauthorized"}');
    await expect(push(f)).rejects.toBeInstanceOf(SignedOut);
    await expect(deleteRemoteAccount('https://api', id, f)).rejects.toBeInstanceOf(SignedOut);
  });

  // The phone may wipe itself on SignedOut, so nothing else may look like it.
  test.each([
    ['a 401 from something in front of the API', 401, '<html>Authentication Required</html>'],
    ['another JSON 401', 401, '{"error":"x"}'],
    ['a rate limit', 429, '{"error":"unauthorized"}'],
    ['a server error', 500, '{"error":"server error"}'],
  ])('%s does not', async (_, status, body) => {
    const e = await push(answer(status, body)).catch((x) => x);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(SignedOut);
  });
});

describe('pullAll', () => {
  const none = Object.fromEntries(SYNCED_TABLES.map((t) => [t, null])) as Record<SyncedTable, string | null>;
  const empty = Object.fromEntries(SYNCED_TABLES.map((t) => [t.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), { rows: [], cursor: null }]));

  test('asks once for every table, sending only the cursors it has', async () => {
    const f = fakeFetch([{ ...empty, payment_modes: { rows: [{ id: 'm', sort_order: 1 }], cursor: '8' } }]);
    const res = await httpRemote('https://api', id, f.fn).pullAll!({ ...none, paymentModes: '7', entries: '3' });
    expect(f.calls.map((c) => c.url)).toEqual(['https://api/api/changes?payment_modes=7&entries=3']);
    expect(res.paymentModes).toEqual({ rows: [{ id: 'm', sortOrder: 1 }], cursor: '8' });
    expect(Object.keys(res)).toEqual(SYNCED_TABLES);
  });

  test('a table with a full page carries on from where it stopped', async () => {
    const full = Array.from({ length: PULL_PAGE }, (_, i) => ({ id: `e${i}` }));
    const f = fakeFetch([{ ...empty, entries: { rows: full, cursor: '1000' } }, { rows: [{ id: 'last' }], cursor: '1001' }]);
    const res = await httpRemote('https://api', id, f.fn).pullAll!(none);
    expect(f.calls.map((c) => c.url)).toEqual(['https://api/api/changes', 'https://api/api/pull?table=entries&since=1000']);
    expect(res.entries.rows).toHaveLength(PULL_PAGE + 1);
    expect(res.entries.cursor).toBe('1001');
  });

  test('a server without the route is asked table by table; any other failure throws', async () => {
    const urls: string[] = [];
    const old = (async (url: string) => {
      urls.push(url);
      return url.includes('/api/changes') ? new Response('', { status: 404 }) : new Response(JSON.stringify({ rows: [], cursor: '5' }));
    }) as unknown as typeof fetch;
    const res = await httpRemote('https://api', id, old).pullAll!({ ...none, entries: '3' });
    expect(urls).toHaveLength(1 + SYNCED_TABLES.length);
    expect(urls).toContain('https://api/api/pull?table=entries&since=3');
    expect(res.settings.cursor).toBe('5');
    const down = (async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
    await expect(httpRemote('https://api', id, down).pullAll!(none)).rejects.toThrow('500');
  });
});
