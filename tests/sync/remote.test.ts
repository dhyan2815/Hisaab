import { deleteRemoteAccount, httpRemote, PULL_PAGE } from '../../src/sync/remote';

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

test('pushProfile PATCHes /api/profile with the bearer header', async () => {
  const f = fakeFetch([]);
  await httpRemote('https://api', id, f.fn).pushProfile!({ name: 'Asha', phone: null });
  expect(f.calls[0].url).toBe('https://api/api/profile');
  expect(f.calls[0].init.method).toBe('PATCH');
  expect(JSON.parse(f.calls[0].init.body as string)).toEqual({ name: 'Asha', phone: null });
});
