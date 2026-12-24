import type { AppDb } from '../db/types';

type Hook = (db: AppDb) => void | Promise<void>;
const hooks: Hook[] = [];

/** Later tasks register budget alerts, summary reschedule, sync, widget refresh here. */
export function registerAfterWrite(fn: Hook): () => void {
  hooks.push(fn);
  return () => {
    const i = hooks.indexOf(fn);
    if (i >= 0) hooks.splice(i, 1);
  };
}

/** Runs hooks in order. A failing hook is logged and never blocks the others or the UI. */
export async function afterEntryWrite(db: AppDb): Promise<void> {
  for (const fn of [...hooks]) {
    try {
      await fn(db);
    } catch (e) {
      console.warn('afterEntryWrite hook failed', e);
    }
    await new Promise((r) => setTimeout(r, 0)); // let a waiting touch or frame go first
  }
}

/** Longer than the sheet's closing animation, so alerts, summaries, nudges and the widget never compete with it. */
const SETTLE_MS = 400;
let pending: AppDb | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/** What the UI calls after a write: the hooks run once things are still, and one time for a quick run of writes. */
export function queueAfterWrite(db: AppDb): void {
  pending = db;
  clearTimeout(timer);
  timer = setTimeout(flushAfterWrite, SETTLE_MS);
}

/** Runs the queued hooks now. Called when the app is left, because Android stops timers in the background. */
export function flushAfterWrite(): void {
  clearTimeout(timer);
  const db = pending;
  pending = null;
  if (db) void afterEntryWrite(db);
}
