import { randomBytes, randomUUID } from 'node:crypto';
import type { GoogleClaims } from './google.js';
import { authenticate, BadRequest, run, selectList, sha256, type Tx } from './sync.js';

export type Profile = { name: string | null; email: string | null; phone: string | null };
/** confirmed: the user has saved their profile before (onboarding done), so a reinstall can skip those steps. */
export type SignIn = {
  userId: string;
  token: string;
  profile: Profile & { confirmed: boolean };
  /** The account's settings row (same snake_case as a pull), so a returning user skips onboarding; null for a new user. */
  settings: Record<string, unknown> | null;
};

const PROFILE = 'name, email, phone';
const SIGNED_IN = `${PROFILE}, profile_updated_at is not null as confirmed`;
const SETTINGS: { sql: string; params?: unknown[] } = { sql: `select ${selectList('settings')} from settings` }; // RLS: the caller's row only

/**
 * A verified Google account → a Hisaab user, with a fresh token (only its sha256 is stored, so the
 * Bearer check and RLS stay as they are). Resolution order:
 * 1. the user that already has this google_sub (reinstall, second phone): the app switches to it;
 * 2. the caller's device identity (beta data) when it isn't linked yet: linked in place, no data lost;
 * 3. a new user.
 */
export async function signInWithGoogle(tx: Tx, claims: GoogleClaims, deviceAuth: string | null): Promise<SignIn> {
  const token = randomBytes(32).toString('hex');
  const hash = sha256(token);
  // Lookup by google_sub crosses users: the by_google_sub policy allows exactly that one row.
  const [, , found] = await tx([
    { sql: "select set_config('app.google_sub', $1, true)", params: [claims.sub] },
    { sql: 'set local role hisaab_app' },
    { sql: 'select id from app_users where google_sub = $1', params: [claims.sub] },
  ]);
  const existing = found[0]?.id as string | undefined;
  if (existing) {
    const [rows, set] = await run(tx, existing, [
      { sql: `update app_users set token_hash = $2 where id = $1 returning ${SIGNED_IN}`, params: [existing, hash] },
      SETTINGS,
    ]);
    return { userId: existing, token, profile: rows[0] as SignIn['profile'], settings: set[0] ?? null };
  }
  const device = await authenticate(tx, deviceAuth);
  if (device) {
    const [rows, set] = await run(tx, device, [{
      sql: `update app_users set google_sub = $2, email = coalesce(email, $3), name = coalesce(name, nullif($4, '')), token_hash = $5
        where id = $1 and google_sub is null returning ${SIGNED_IN}`,
      params: [device, claims.sub, claims.email, claims.name, hash],
    }, SETTINGS]);
    if (rows[0]) return { userId: device, token, profile: rows[0] as SignIn['profile'], settings: set[0] ?? null };
  }
  const uid = randomUUID();
  const [rows] = await run(tx, uid, [{
    sql: `insert into app_users (id, token_hash, google_sub, email, name) values ($1, $2, $3, $4, nullif($5, '')) returning ${SIGNED_IN}`,
    params: [uid, hash, claims.sub, claims.email, claims.name],
  }]);
  return { userId: uid, token, profile: rows[0] as SignIn['profile'], settings: null };
}

const NAME_MAX = 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+91\d{10}$/; // E.164, India

/** Validated subset of { name, email, phone }; phone may be null (cleared). Throws BadRequest. */
export function parseProfile(body: unknown): Partial<Profile> {
  if (typeof body !== 'object' || body === null) throw new BadRequest('body must be an object');
  const b = body as Record<string, unknown>;
  const out: Partial<Profile> = {};
  if ('name' in b) {
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    if (!name || name.length > NAME_MAX) throw new BadRequest(`name must be 1-${NAME_MAX} characters`);
    out.name = name;
  }
  if ('email' in b) {
    const email = typeof b.email === 'string' ? b.email.trim() : '';
    if (email.length > 254 || !EMAIL.test(email)) throw new BadRequest('bad email');
    out.email = email;
  }
  if ('phone' in b) {
    if (b.phone !== null && (typeof b.phone !== 'string' || !PHONE.test(b.phone))) throw new BadRequest('phone must be +91 and 10 digits');
    out.phone = b.phone as string | null;
  }
  if (!Object.keys(out).length) throw new BadRequest('nothing to update');
  return out;
}

/** PATCH /api/profile body → the caller's app_users row. Returns the stored profile. */
export async function updateProfile(tx: Tx, uid: string, body: unknown): Promise<Profile> {
  const p = parseProfile(body);
  const cols = Object.keys(p) as (keyof Profile)[]; // only whitelisted names reach the SQL
  const set = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
  const [rows] = await run(tx, uid, [{
    sql: `update app_users set ${set}, profile_updated_at = now() where id = $1 returning ${PROFILE}`,
    params: [uid, ...cols.map((c) => p[c])],
  }]);
  return rows[0] as Profile;
}
