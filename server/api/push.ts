import { handler } from '../lib/http.js';
import { pushRows } from '../lib/sync.js';

/** POST { table, rows } — upsert the caller's rows, last-write-wins. */
export const POST = handler(async (tx, uid, req) => {
  const { table, rows } = (await req.json()) ?? {};
  await pushRows(tx, uid, String(table), rows);
});
