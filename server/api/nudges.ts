import catalog from '../nudges.json' with { type: 'json' };
import { json } from '../lib/http.js';

/** GET — the nudge message catalog (#41). Public static text, no user data. */
export function GET() {
  return json(catalog);
}
