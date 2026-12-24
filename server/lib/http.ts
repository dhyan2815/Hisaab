import { neon } from '@neondatabase/serverless';
import { authenticate, BadRequest, type Tx } from './sync.js';

const sql = neon(process.env.DATABASE_URL!);
/** One HTTP round trip = one Postgres transaction. */
export const tx: Tx = (queries) => sql.transaction(queries.map((q) => sql.query(q.sql, q.params ?? []))) as never;

/** True when the database answers. */
export const dbReachable = () => sql.query('select 1').then(() => true, () => false);

/** Answers can hold personal data, so nothing between the server and the app may keep a copy. */
export const json = (body: unknown, status = 200, cache = 'private, no-store') =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': cache, 'x-content-type-options': 'nosniff' },
  });

/** Maps thrown errors to 400 (bad input) / 500. */
export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof BadRequest || e instanceof SyntaxError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: 'server error' }, 500);
  }
}

/** Authenticates the caller, runs fn as that user, maps errors to 400/401/500. */
export const handler = (fn: (tx: Tx, uid: string, req: Request) => Promise<unknown>) => (req: Request) =>
  guard(async () => {
    const uid = await authenticate(tx, req.headers.get('authorization'));
    if (!uid) return json({ error: 'unauthorized' }, 401);
    return json((await fn(tx, uid, req)) ?? { ok: true });
  });
