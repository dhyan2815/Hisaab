import { handler } from '../lib/http.js';
import { pullRows } from '../lib/sync.js';

/** GET ?table=&since= — the caller's rows changed after `since`, at most one page. */
export const GET = handler(async (tx, uid, req) => {
  const q = new URL(req.url).searchParams;
  return pullRows(tx, uid, q.get('table') ?? '', q.get('since'));
});
