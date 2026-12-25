// Live check against a deployment: two throwaway identities, RLS isolation, then cleanup.
// Usage (from server/): node --env-file=<pulled env> scripts/smoke.mjs https://<deployment>
import { Pool } from '@neondatabase/serverless';
import { randomBytes, randomUUID } from 'node:crypto';

const base = process.argv[2];
const ident = () => ({ id: randomUUID(), token: randomBytes(32).toString('hex') });
const A = ident();
const B = ident();
const call = (who, path, init = {}) =>
  fetch(base + path, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${who.id}.${who.token}` } });
const ts = new Date().toISOString();
const entry = (id, userId, amount) => ({
  id, user_id: userId, created_at: ts, updated_at: ts, deleted_at: null, type: 'expense', amount_rupees: amount,
  occurred_at: ts, occurred_date: ts.slice(0, 10), category_id: randomUUID(), payment_mode_id: randomUUID(), note: null,
});
const push = (who, rows) => call(who, '/api/push', { method: 'POST', body: JSON.stringify({ table: 'entries', rows }) });
const pull = async (who) => (await (await call(who, '/api/pull?table=entries')).json()).rows;
const check = (ok, msg) => {
  if (!ok) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};

const e1 = randomUUID();
try {
  check((await call({ id: A.id, token: 'x' }, '/api/pull?table=entries')).status === 401, 'malformed token → 401');
  check((await push(A, [entry(e1, A.id, 5000)])).status === 200, 'A pushes an entry');
  check((await call({ ...A, token: B.token }, '/api/pull?table=entries')).status === 401, "B's token on A's id → 401");
  check((await pull(A)).length === 1, 'A pulls its entry');
  check((await pull(B)).length === 0, "B can't read A's rows");
  check((await push(B, [entry(randomUUID(), A.id, 1)])).status !== 200, "B can't insert a row owned by A");
  check((await push(B, [{ ...entry(e1, B.id, 1), updated_at: new Date(Date.now() + 1000).toISOString() }])).status !== 200, "B can't overwrite A's row");
  check((await pull(A))[0].amount_rupees === 5000, "A's row unchanged");
  const all = async (who) => (await (await call(who, '/api/changes')).json()).entries.rows.length;
  check((await all(A)) === 1 && (await all(B)) === 0, '/api/changes returns only your own rows');
  console.log('RLS OK');
  const patch = (who, body) => call(who, '/api/profile', { method: 'PATCH', body: JSON.stringify(body) });
  const prof = await patch(A, { name: 'Smoke Test', phone: '+919876543210' });
  check(prof.status === 200 && (await prof.json()).name === 'Smoke Test', 'A updates its profile');
  check((await patch(A, { phone: '12345' })).status === 400, 'bad phone → 400');
  const g = await fetch(base + '/api/auth/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: 'x.y.z' }) });
  check(g.status === 401, 'forged Google ID token → 401 (needs GOOGLE_WEB_CLIENT_ID set, else 500)');
  check((await call(B, '/api/signout', { method: 'POST' })).status === 200 && (await all(B)) === 0, 'sign out answers, and leaves an identity without Google alone');
  check((await call(A, '/api/account', { method: 'DELETE' })).status === 200, 'A deletes its account');
  check((await call(A, '/api/pull?table=entries')).status === 401, "A's account is gone and its id can't come back");
  check((await call(A, '/api/account', { method: 'DELETE' })).status === 200, 'deleting again still succeeds');
} finally {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
  await pool.query('delete from app_users where id = any($1::uuid[])', [[A.id, B.id]]);
  await pool.query("delete from deleted_users where id_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [A.id]);
  await pool.end();
  console.log('cleaned up test identities');
}
