import { guard, handler, json, tx } from '../lib/http.js';
import { deleteAccount, wasDeleted } from '../lib/sync.js';

const remove = handler((t, uid) => deleteAccount(t, uid));

/**
 * DELETE — removes the caller and (cascade) every row they own. Repeating it succeeds too: a phone that lost the
 * first answer must still be able to finish its own wipe.
 */
export const DELETE = (req: Request) =>
  guard(async () => ((await wasDeleted(tx, req.headers.get('authorization'))) ? json({ ok: true }) : remove(req)));
