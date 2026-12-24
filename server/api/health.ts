import { dbReachable, json } from '../lib/http.js';

/** GET (also served at /) — public status: API up and database reachable. No user data. "Up" is kept 15 s, so many calls don't mean many queries. */
export async function GET() {
  const db = await dbReachable();
  return json({ service: 'hisaab-api', ok: db, db: db ? 'up' : 'down', time: new Date().toISOString() }, db ? 200 : 503, db ? 'public, max-age=0, s-maxage=15' : undefined);
}
