import { handler } from '../lib/http.js';
import { signOut } from '../lib/sync.js';

/** POST — Sign out: the caller's token stops working. The next Google sign-in makes a new one. */
export const POST = handler((tx, uid, req) => signOut(tx, uid, req.headers.get('authorization')));
