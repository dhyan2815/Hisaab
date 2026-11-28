import { dbReachable, json } from '../lib/http.js';

/** GET (also served at /) — public status: API up and database reachable. No user data. */
export async function GET() {
  const db = await dbReachable();
  return json({ service: 'hisaab-api', ok: db, db: db ? 'up' : 'down', time: new Date().toISOString() }, db ? 200 : 503);
}
