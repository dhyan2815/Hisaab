import { createPublicKey, verify, type KeyObject } from 'node:crypto';

export type GoogleClaims = { sub: string; email: string; name: string };
/** Google's public signing key for a `kid`, or null when Google doesn't publish one. */
export type KeyLookup = (kid: string) => Promise<KeyObject | null>;

const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

let keys = new Map<string, KeyObject>();
let fetchedAt = 0;
/** Google's JWKS, refetched (at most once a minute) when a token names an unknown key (rotation). */
export const googleKeys: KeyLookup = async (kid) => {
  if (!keys.has(kid) && Date.now() - fetchedAt > 60_000) {
    const res = await fetch(JWKS_URL);
    if (!res.ok) throw new Error(`google jwks ${res.status}`);
    const { keys: jwks } = (await res.json()) as { keys: { kid: string }[] };
    keys = new Map(jwks.map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' } as Parameters<typeof createPublicKey>[0])]));
    fetchedAt = Date.now();
  }
  return keys.get(kid) ?? null;
};

const part = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

/**
 * The verified claims of a Google ID token, or null: bad signature, wrong `aud` (our web client ID)
 * or `iss`, expired, or an unverified email. Throws only when Google's keys can't be fetched.
 */
export async function verifyGoogleIdToken(idToken: string, audience: string, lookup: KeyLookup = googleKeys, now = Date.now()): Promise<GoogleClaims | null> {
  const [h, p, sig, extra] = idToken.split('.');
  if (!h || !p || !sig || extra !== undefined) return null;
  let header, claims;
  try {
    header = part(h);
    claims = part(p);
  } catch {
    return null;
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string') return null;
  const key = await lookup(header.kid);
  if (!key || !verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(sig, 'base64url'))) return null;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience || !aud.includes(audience) || !ISSUERS.includes(claims.iss)) return null;
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now) return null;
  if ((claims.email_verified !== true && claims.email_verified !== 'true') || typeof claims.sub !== 'string' || typeof claims.email !== 'string') return null;
  return { sub: claims.sub, email: claims.email, name: typeof claims.name === 'string' ? claims.name : '' };
}
