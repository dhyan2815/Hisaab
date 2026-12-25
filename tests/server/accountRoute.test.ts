/**
 * @jest-environment node
 */
// The real route and http.ts, with only Neon's driver swapped for the test Postgres (pg.ts).
import { DELETE } from '../../server/api/account';
import { GET } from '../../server/api/changes';
import { POST as SIGN_OUT } from '../../server/api/signout';
import { tx, usePostgres } from './pg';

jest.mock('@neondatabase/serverless', () => ({
  neon: () => ({
    query: (sql: string, params: unknown[]) => ({ sql, params }),
    transaction: (queries: never[]) => jest.requireActual<typeof import('./pg')>('./pg').tx(queries),
  }),
}), { virtual: true });

usePostgres();
const ID = '11111111-1111-4111-8111-111111111111';
const req = (method: string, path: string, token = 'a'.repeat(64)) =>
  new Request(`http://x${path}`, { method, headers: { authorization: `Bearer ${ID}.${token}` } });

test('DELETE /api/account succeeds again when the first answer got lost, and the account stays gone (#99)', async () => {
  const first = await GET(req('GET', '/api/changes'));
  expect(first.status).toBe(200);
  expect(first.headers.get('cache-control')).toBe('private, no-store');
  expect((await DELETE(req('DELETE', '/api/account', 'b'.repeat(64)))).status).toBe(401); // wrong token
  for (let i = 0; i < 2; i++) {
    const res = await DELETE(req('DELETE', '/api/account'));
    expect([res.status, await res.json()]).toEqual([200, { ok: true }]);
  }
  expect((await GET(req('GET', '/api/changes'))).status).toBe(401);
  expect((await tx([{ sql: 'select id from app_users' }]))[0]).toEqual([]);
});

test('POST /api/signout: the old token gets 401 afterwards, on every route (#101)', async () => {
  await GET(req('GET', '/api/changes')); // claims the id
  await tx([{ sql: "update app_users set google_sub = 'g-1'" }]);
  expect((await SIGN_OUT(req('POST', '/api/signout', 'b'.repeat(64)))).status).toBe(401); // wrong token cancels nothing
  expect((await GET(req('GET', '/api/changes'))).status).toBe(200);
  const res = await SIGN_OUT(req('POST', '/api/signout'));
  expect([res.status, await res.json()]).toEqual([200, { ok: true }]);
  const refused = await GET(req('GET', '/api/changes'));
  expect([refused.status, await refused.json()]).toEqual([401, { error: 'unauthorized' }]); // the app looks for exactly this
  expect((await SIGN_OUT(req('POST', '/api/signout'))).status).toBe(401);
});
