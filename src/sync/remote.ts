import { authHeader, type Identity } from '../auth/identity';
import { timedFetch } from '../lib/timedFetch';
import { SYNCED_TABLES, type Pulled, type Remote, type SyncedTable } from './sync';

/** Server page size (server/lib/sync.ts PAGE): a full page means there may be more. */
export const PULL_PAGE = 1000;

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
export const camelRow = (r: Record<string, unknown>) => keys(r, camel);
const keys = (r: Record<string, unknown>, f: (k: string) => string) => Object.fromEntries(Object.entries(r).map(([k, v]) => [f(k), v]));

/**
 * The server refused this phone's token: the account was signed in on another phone since, or deleted there.
 * Only our API's own answer counts, never a 401 from something in front of it, because the phone may wipe itself.
 */
export class SignedOut extends Error {
  constructor() {
    super('signed out by the server (401)');
  }
}
async function failure(what: string, res: Response): Promise<Error> {
  const body = res.status === 401 ? await res.json().catch(() => null) : null;
  return body?.error === 'unauthorized' ? new SignedOut() : new Error(`${what} failed: ${res.status}`);
}

/** Deletes this identity and all its cloud rows. Throws unless the server confirms. */
export async function deleteRemoteAccount(baseUrl: string, identity: Identity, fetchFn: typeof fetch = timedFetch): Promise<void> {
  const res = await fetchFn(`${baseUrl}/api/account`, { method: 'DELETE', headers: { authorization: authHeader(identity) } });
  if (!res.ok) throw await failure('delete account', res);
}

/** Sign out: the server stops accepting this identity's token. Throws unless the server confirms. */
export async function cancelRemoteToken(baseUrl: string, identity: Identity, fetchFn: typeof fetch = timedFetch): Promise<void> {
  const res = await fetchFn(`${baseUrl}/api/signout`, { method: 'POST', headers: { authorization: authHeader(identity) } });
  if (!res.ok) throw new Error(`cancel token failed: ${res.status}`);
}

/** The Vercel API (server/api). The local schema is camelCase; the server's is snake_case. */
export function httpRemote(baseUrl: string, identity: Identity, fetchFn: typeof fetch = timedFetch): Remote {
  const send = (path: string, init: RequestInit = {}) => fetchFn(baseUrl + path, {
    ...init,
    headers: { 'content-type': 'application/json', authorization: authHeader(identity) },
  });
  const read = async (path: string, res: Response) => {
    if (!res.ok) throw await failure(`sync ${path.split('?')[0]}`, res);
    return res.json();
  };
  const call = async (path: string, init?: RequestInit) => read(path, await send(path, init));
  const camelRows = (rows: Record<string, unknown>[]) => rows.map((r) => keys(r, camel));
  /** One table, page after page. */
  const pull = async (table: SyncedTable, since: string | null): Promise<Pulled> => {
    const rows: Record<string, unknown>[] = [];
    let cursor = since;
    for (;;) {
      const page = await call(`/api/pull?table=${snake(table)}${cursor ? `&since=${cursor}` : ''}`);
      rows.push(...camelRows(page.rows));
      cursor = page.cursor;
      if (page.rows.length < PULL_PAGE) return { rows, cursor };
    }
  };
  return {
    pull,
    async push(table, rows) {
      await call('/api/push', { method: 'POST', body: JSON.stringify({ table: snake(table), rows: rows.map((r) => keys(r, snake)) }) });
    },
    async pullAll(since) {
      const path = '/api/changes';
      const query = SYNCED_TABLES.flatMap((t) => (since[t] ? [`${snake(t)}=${since[t]}`] : [])).join('&');
      const res = await send(query ? `${path}?${query}` : path);
      // 404: a server deployed before this route. Ask it table by table, as before.
      const all = res.status === 404 ? null : await read(path, res);
      const out = {} as Record<SyncedTable, Pulled>;
      for (const t of SYNCED_TABLES) {
        const first = all?.[snake(t)];
        if (!first) { out[t] = await pull(t, since[t]); continue; }
        // A full page means there may be more.
        const rest = first.rows.length < PULL_PAGE ? { rows: [], cursor: first.cursor } : await pull(t, first.cursor);
        out[t] = { rows: [...camelRows(first.rows), ...rest.rows], cursor: rest.cursor };
      }
      return out;
    },
    async pushProfile(p) {
      await call('/api/profile', { method: 'PATCH', body: JSON.stringify(p) });
    },
  };
}
