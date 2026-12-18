import { signInWithGoogle } from '../../lib/account.js';
import { verifyGoogleIdToken } from '../../lib/google.js';
import { guard, json, tx } from '../../lib/http.js';

/**
 * POST { idToken } — Google sign-in (no password, first sign-in creates the account).
 * Send the device identity as `Authorization` so its existing data gets linked. → { userId, token, profile }
 */
export const POST = (req: Request) =>
  guard(async () => {
    const audience = process.env.GOOGLE_WEB_CLIENT_ID;
    if (!audience) throw new Error('GOOGLE_WEB_CLIENT_ID not set');
    const { idToken } = (await req.json()) ?? {};
    const claims = await verifyGoogleIdToken(String(idToken ?? ''), audience);
    if (!claims) return json({ error: 'unauthorized' }, 401);
    return json(await signInWithGoogle(tx, claims, req.headers.get('authorization')));
  });
