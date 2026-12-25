import { handler } from '../lib/http.js';
import { pullAll } from '../lib/sync.js';

/** GET ?<table>=<since>&… — /api/pull for every table in one request: { <table>: { rows, cursor } }, at most one page each. */
export const GET = handler(async (tx, uid, req) => pullAll(tx, uid, new URL(req.url).searchParams));
