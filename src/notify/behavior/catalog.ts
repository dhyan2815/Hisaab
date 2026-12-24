import { nudgeCache } from '../../db/schema';
import type { AppDb } from '../../db/types';
import { timedFetch } from '../../lib/timedFetch';

export const CATEGORIES = ['lowBalance', 'overspend', 'noLog', 'milestone', 'general'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Catalog = { version: number; en: Record<Category, string[]>; gu: Record<Category, string[]> };

/** The catalog only when every language has every category with at least one line; else null. */
export function parseCatalog(raw: unknown): Catalog | null {
  const c = raw as Catalog | null;
  const ok = (['en', 'gu'] as const).every((l) => CATEGORIES.every((k) => {
    const lines: unknown = c?.[l]?.[k];
    return Array.isArray(lines) && lines.length > 0 && lines.every((x) => typeof x === 'string' && x);
  }));
  return ok ? c : null;
}

export function readCatalog(db: AppDb): Catalog | null {
  const row = db.select().from(nudgeCache).get();
  return row ? parseCatalog(JSON.parse(row.body)) : null;
}

/** Downloads the messages (#41); true when they changed. Never throws: offline or a bad response keeps the cached copy. */
export async function refreshCatalog(db: AppDb, apiUrl: string, fetchImpl: typeof fetch = timedFetch): Promise<true | undefined> {
  try {
    const res = await fetchImpl(`${apiUrl}/api/nudges`);
    const catalog = res.ok ? parseCatalog(await res.json()) : null;
    if (!catalog) return;
    const body = JSON.stringify(catalog);
    if (db.select().from(nudgeCache).get()?.body === body) return;
    db.insert(nudgeCache).values({ id: 1, body }).onConflictDoUpdate({ target: nudgeCache.id, set: { body } }).run();
    return true;
  } catch (e) {
    console.warn('nudge catalog refresh failed', e);
  }
}
