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
  }
}
