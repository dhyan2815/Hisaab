import { getTableName, type Table } from 'drizzle-orm';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

type Query<T> = { prepare(): { all(): T[] } };
type Slot = { table: string; all: () => unknown[]; rows: unknown[]; version: number; subs: Set<() => void> };

/** Results kept for screens that may come back (the previous month, an earlier filter). */
const MAX_SLOTS = 40;

/**
 * One shared result per key. drizzle's useLiveQuery gave every hook its own copy and ran the full query again for
 * every single row a write touched, so a sync of 500 entries meant 500 reloads of every list on every mounted tab.
 */
const slots = new Map<string, Slot>();
/** Slots some mounted component reads. Apart from `slots`, so an evicted one that is still shown keeps updating. */
const shown = new Set<Slot>();
/** Goes up on every change to a table; a slot read at an older version is stale. */
const versions = new Map<string, number>();
const versionOf = (table: string) => versions.get(table) ?? 0;

const changed = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  // SQLite reports each changed row on its own; the timer folds a burst into one read.
  addDatabaseChangeListener(({ tableName }) => {
    versions.set(tableName, versionOf(tableName) + 1);
    changed.add(tableName);
    timer ??= setTimeout(flush, 0);
  });
}

function flush() {
  timer = undefined;
  const tables = new Set(changed);
  changed.clear();
  const hit = [...shown].filter((s) => tables.has(s.table));
  hit.forEach(refresh);
  // Every reader is told, even if a render already refreshed the slot; React skips those whose rows are the same.
  for (const s of hit) [...s.subs].forEach((f) => f());
}

/** Same values, ignoring the sync flag: no screen shows it, and every sync flips it on each pushed row. */
function sameRow(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  for (const k in b) if (k !== 'dirty' && a[k] !== b[k]) return false;
  return true;
}

/** Keeps the old object for every unchanged row (memoised rows skip rendering), and the old array if nothing changed. */
function reuse(prev: unknown[], next: unknown[]): unknown[] {
  type Row = Record<string, unknown>;
  const keyOf = (r: unknown, i: number) => (r as Row).id ?? i;
  const old = new Map(prev.map((r, i) => [keyOf(r, i), r]));
  let same = prev.length === next.length;
  const rows = next.map((r, i) => {
    const o = old.get(keyOf(r, i));
    const row = o !== undefined && sameRow(o as Row, r as Row) ? o : r;
    if (row !== prev[i]) same = false;
    return row;
  });
  return same ? prev : rows;
}

function refresh(slot: Slot) {
  const version = versionOf(slot.table);
  if (slot.version === version) return;
  slot.version = version;
  slot.rows = reuse(slot.rows, slot.all());
}

function acquire<T>(key: string, query: () => Query<T>): Slot {
  listen();
  const cached = slots.get(key);
  if (cached) {
    refresh(cached);
    return cached;
  }
  const q = query();
  const table = getTableName((q as unknown as { config: { table: Table } }).config.table);
  const prepared = q.prepare(); // kept, so a refresh doesn't build and compile the SQL again
  const slot: Slot = { table, all: () => prepared.all(), rows: prepared.all(), version: versionOf(table), subs: new Set() };
  slots.set(key, slot);
  if (slots.size > MAX_SLOTS) {
    for (const [k, s] of slots) if (s !== slot && !s.subs.size) { slots.delete(k); break; }
  }
  return slot;
}

/**
 * Live rows of a drizzle select, read synchronously, so the first frame (and the first frame after `key` changes)
 * already shows the right rows. `key` must name everything the query depends on.
 */
export function useLive<T>(query: () => Query<T>, key: string): T[] {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const slot = useMemo(() => acquire(key, query), [key]);
  const subscribe = useCallback((onChange: () => void) => {
    slot.subs.add(onChange);
    shown.add(slot);
    refresh(slot); // the table may have changed between render and here
    return () => {
      slot.subs.delete(onChange);
      if (!slot.subs.size) shown.delete(slot);
    };
  }, [slot]);
  return useSyncExternalStore(subscribe, () => slot.rows) as T[];
}

/** Forgets every cached result: a different user or a wiped database. Call while no screen is mounted. */
export function resetLive(): void {
  slots.clear();
}
