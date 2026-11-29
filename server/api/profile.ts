import { updateProfile } from '../lib/account.js';
import { handler } from '../lib/http.js';

/** PATCH { name?, email?, phone? } — the caller's profile; returns it. */
export const PATCH = handler(async (tx, uid, req) => updateProfile(tx, uid, await req.json()));
