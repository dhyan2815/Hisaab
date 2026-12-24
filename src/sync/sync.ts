import { and, count, eq, inArray, isNotNull, lt } from 'drizzle-orm';
import { budgetAlertsSent, budgets, categories, entries, favorites, paymentModes, profile, settings, syncState } from '../db/schema';
import type { AppDb } from '../db/types';

/** Push/pull order: parents first. */
export const TABLES = { categories, paymentModes, entries, budgets, budgetAlertsSent, favorites, settings } as const;
export type SyncedTable = keyof typeof TABLES;
export const SYNCED_TABLES = Object.keys(TABLES) as SyncedTable[];

type Row = Record<string, unknown>;
export type Pulled = { rows: Row[]; cursor: string | null };
/** Rows are the local camelCase shape without `dirty`. */
export type Remote = {
  push(table: SyncedTable, rows: Row[]): Promise<void>;
  pull(table: SyncedTable, since: string | null): Promise<Pulled>;
  /** Every table in one request. Absent: `pull` runs once per table. */
  pullAll?(since: Record<SyncedTable, string | null>): Promise<Record<SyncedTable, Pulled>>;
  /** PATCH /api/profile (#16). Absent: profile stays local. */
  pushProfile?(p: { name?: string; email?: string; phone: string | null }): Promise<void>;
};

/** Soft-deleted rows stay this long before purge, so the 5 s Undo always finds its row. */
export const PURGE_AFTER_MS = 10 * 60 * 1000;
/** Categories/modes are never purged: old entries still need their names. */
const PURGEABLE = [entries, budgets, budgetAlertsSent, favorites];
const PUSH_CHUNK = 500; // server's per-request limit
const APPLY_CHUNK = 200;

// Every synced table shares these columns; drizzle can't type a union of tables, so view each as `entries`.
const tbl = (name: SyncedTable) => TABLES[name] as unknown as typeof entries;

export async function syncOnce(db: AppDb, remote: Remote, now = new Date()): Promise<{ pushed: number; pulled: number }> {
  let pushed = 0;
  let pulled = 0;
  for (const name of SYNCED_TABLES) {
    const t = tbl(name);
    const dirty = db.select().from(t).where(eq(t.dirty, 1)).all();
    for (let i = 0; i < dirty.length; i += PUSH_CHUNK) {
      const chunk = dirty.slice(i, i + PUSH_CHUNK);
      await remote.push(name, chunk.map(({ dirty: _, ...r }) => r));
      // Only rows unchanged since the snapshot go clean; an edit made during the push stays dirty.
      db.transaction((tx) => {
        for (const r of chunk) tx.update(t).set({ dirty: 0 }).where(and(eq(t.id, r.id), eq(t.updatedAt, r.updatedAt))).run();
      });
      pushed += chunk.length;
    }
  }
  const prof = remote.pushProfile && db.select().from(profile).where(eq(profile.dirty, 1)).get();
  if (prof) {
    await remote.pushProfile!({ ...(prof.name && { name: prof.name }), ...(prof.email && { email: prof.email }), phone: prof.phone });
    db.update(profile).set({ dirty: 0 }).where(and(eq(profile.userId, prof.userId), eq(profile.updatedAt, prof.updatedAt))).run();
  }
  const cursors = new Map(db.select().from(syncState).all().map((r) => [r.tableName, r.lastPulledAt]));
  const since = Object.fromEntries(SYNCED_TABLES.map((n) => [n, cursors.get(n) ?? null])) as Record<SyncedTable, string | null>;
  const all = await remote.pullAll?.(since);
  for (const name of SYNCED_TABLES) {
    const t = tbl(name);
    const { rows, cursor } = all ? all[name] : await remote.pull(name, since[name]);
    for (let i = 0; i < rows.length; i += APPLY_CHUNK) {
      if (i) await new Promise((r) => setTimeout(r, 0)); // a first pull of thousands of rows never freezes the screen
      const chunk = rows.slice(i, i + APPLY_CHUNK);
      db.transaction((tx) => {
        const locals = new Map(tx.select({ id: t.id, dirty: t.dirty, updatedAt: t.updatedAt }).from(t)
          .where(inArray(t.id, chunk.map((r) => r.id as string))).all().map((l) => [l.id, l]));
        for (const row of chunk) {
          const id = row.id as string;
          const local = locals.get(id);
          const incoming = { ...row, dirty: 0 } as typeof t.$inferInsert;
          if (!local) tx.insert(t).values(incoming).run();
          // A dirty local row wins unless the incoming one is newer (LWW); it pushes next round.
          else if (!local.dirty || (row.updatedAt as string) > local.updatedAt) tx.update(t).set(incoming).where(eq(t.id, id)).run();
          else continue;
          locals.set(id, { id, dirty: 0, updatedAt: row.updatedAt as string }); // the same row can come twice in one pull
        }
      });
    }
    // Last, so a pull cut short is simply pulled again.
    db.insert(syncState).values({ tableName: name, lastPulledAt: cursor })
      .onConflictDoUpdate({ target: syncState.tableName, set: { lastPulledAt: cursor } }).run();
    pulled += rows.length;
  }
  const cutoff = new Date(now.getTime() - PURGE_AFTER_MS).toISOString();
  db.transaction((tx) => {
    for (const t of PURGEABLE) tx.delete(t).where(and(isNotNull(t.deletedAt), eq(t.dirty, 0), lt(t.deletedAt, cutoff))).run();
  });
  return { pushed, pulled };
}

/** Rows not yet backed up. */
export function hasUnsyncedChanges(db: AppDb): number {
  return SYNCED_TABLES.reduce((n, name) => n + db.select({ c: count() }).from(tbl(name)).where(eq(tbl(name).dirty, 1)).get()!.c, 0)
    + db.select({ c: count() }).from(profile).where(eq(profile.dirty, 1)).get()!.c;
}

/** First pull after install: entries never pulled and none local. Drives the skeleton placeholder. */
export function isFirstPull(db: AppDb): boolean {
  const pulledOnce = db.select().from(syncState).where(eq(syncState.tableName, 'entries')).get();
  return !pulledOnce && db.select({ c: count() }).from(entries).get()!.c === 0;
}

/** One run at a time; requests during a run collapse into one follow-up run. */
export function makeRunner(fn: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  let queued = false;
  const run = (): Promise<void> => {
    if (running) {
      queued = true;
      return running;
    }
    running = (async () => {
      try {
        await fn();
      } finally {
        running = null;
        if (queued) {
          queued = false;
          void run();
        }
      }
    })();
    return running;
  };
  return run;
}
