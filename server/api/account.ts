import { handler } from '../lib/http.js';
import { deleteAccount } from '../lib/sync.js';

/** DELETE — removes the caller and (cascade) every row they own. */
export const DELETE = handler((tx, uid) => deleteAccount(tx, uid));
