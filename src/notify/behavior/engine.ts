import { lt } from 'drizzle-orm';
import { getSettings } from '../../db/repo/settings';
import { nudgeLog } from '../../db/schema';
import type { AppDb } from '../../db/types';
import { addDays, istDateTime, toISTDate } from '../../lib/dates';
import type { Scheduler } from '../scheduler';
import { readCatalog, type Category } from './catalog';
import { evaluate, type Candidate } from './rules';

const DAYS = 7;
/** 3 a day: slots 0 and 1 carry data-driven messages (low balance, overspend, milestone), slot 2 is general. */
const SLOTS = [0, 1, 2];
const DATA_SLOTS = 2;
const TITLE = 'Hisaab';

type Pick = { category: Category; values: Candidate['values']; key?: string };
const GENERAL: Pick = { category: 'general', values: {} };

const nudgeId = (date: string, slot: number) => `nudge:${date}:${slot}`;

/** One random time in each third of 09:00-21:00 IST (09:15-20:44 in all), always at least 30 minutes after the previous one. */
function slotTime(date: string, slot: number, random: () => number): string {
  const min = 9 * 60 + slot * 240 + 15 + Math.floor(random() * 210);
  const hhmm = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  return istDateTime(date, hhmm).toISOString();
}

const fill = (line: string, values: Candidate['values']) =>
  line.replace(/\{\{(\w+)\}\}/g, (all, k: keyof Candidate['values']) => String(values[k] ?? all));

/**
 * Text last scheduled per nudge since the app started. In memory on purpose: Android can drop scheduled
 * notifications (a force stop), so each app start schedules them all once more.
 */
const scheduledText = new Map<string, string>();

let queue: Promise<unknown> = Promise.resolve();

/**
 * Plans the next 7 days x 3 nudges (#41). Safe to call any number of times: ids are per slot and a slot keeps
 * its time. Slots already fired are history; every later one is rewritten from the current data.
 */
export function runNudges(db: AppDb, userId: string, now: Date, scheduler: Scheduler, random: () => number = Math.random): Promise<void> {
  const run = queue.then(() => plan(db, userId, now, scheduler, random));
  queue = run.catch(() => {});
  return run;
}

async function plan(db: AppDb, userId: string, now: Date, scheduler: Scheduler, random: () => number): Promise<void> {
  await scheduler.cancel('daily-reminder'); // the removed 9:30 PM reminder, still queued on upgraded phones
  const settings = getSettings(db, userId);
  const today = toISTDate(now);
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i));
  if (!settings.onboarded) {
    for (const date of dates) for (const slot of SLOTS) await scheduler.cancel(nudgeId(date, slot));
    db.delete(nudgeLog).run();
    return;
  }
  const catalog = readCatalog(db);
  if (!catalog) return;
  const lines = catalog[settings.language];

  db.delete(nudgeLog).where(lt(nudgeLog.istDate, addDays(today, -60))).run();
  const stored = new Map(db.select().from(nudgeLog).all().map((r) => [r.id, r]));
  const fired = [...stored.values()].filter((r) => new Date(r.fireAt) <= now).sort((a, b) => a.fireAt.localeCompare(b.fireAt));
  // Next line per category: one after the last one that fired.
  const next = new Map<Category, number>();
  for (const r of fired) next.set(r.category, r.lineIndex + 1);

  for (const date of dates) {
    const free = SLOTS
      .map((slot) => ({ slot, id: `${date}:${slot}`, fireAt: stored.get(`${date}:${slot}`)?.fireAt ?? slotTime(date, slot, random) }))
      .filter((s) => new Date(s.fireAt) > now);
    const picks = assign(date === today ? todayCandidates() : [{ category: 'noLog', values: {} }], free.map((f) => f.slot));

    for (const [i, { slot, id, fireAt }] of free.entries()) {
      let pick = picks[i];
      let index = usableLine(pick);
      if (index < 0) { pick = GENERAL; index = usableLine(pick); }
      next.set(pick.category, index + 1);
      const row = { id, istDate: date, slot, fireAt, category: pick.category, lineIndex: index, key: pick.key ?? null };
      const text = fill(lines[pick.category][index], pick.values);
      // This runs for 21 slots after every save: only touch what changed. No row: never queued, or wiped with its notification.
      const old = stored.get(id);
      const sameRow = old && (Object.keys(row) as (keyof typeof row)[]).every((k) => old[k] === row[k]);
      if (sameRow && scheduledText.get(id) === text) continue;
      // Scheduled first: a row is the record that it was queued, so a failure leaves none.
      await scheduler.schedule(nudgeId(date, slot), TITLE, text, new Date(fireAt));
      scheduledText.set(id, text);
      if (sameRow) continue;
      db.insert(nudgeLog).values(row).onConflictDoUpdate({ target: nudgeLog.id, set: row }).run();
    }
  }

  /** What applies now, minus what its cooldown rules out. */
  function todayCandidates(): Candidate[] {
    return evaluate(db, userId, now).filter((c) =>
      !fired.some((r) => r.istDate === today && r.category === c.category)
      && !(c.category === 'lowBalance' && fired.some((r) => r.istDate === addDays(today, -1) && r.category === 'lowBalance'))
      && !(c.key && fired.some((r) => r.key === c.key)));
  }

  /** The first line from the cursor whose placeholder we can fill, or -1. */
  function usableLine({ category, values }: Pick): number {
    const pool = lines[category];
    const start = next.get(category) ?? 0;
    for (let k = 0; k < pool.length; k++) {
      const i = (start + k) % pool.length;
      if (!fill(pool[i], values).includes('{{')) return i;
    }
    return -1;
  }
}

/**
 * Data candidates take the free data slots (0 and 1) in priority order; noLog only fills a data slot they left
 * empty (the later one). Slot 2 and everything else is general.
 */
function assign(candidates: Pick[], freeSlots: number[]): Pick[] {
  const out: Pick[] = Array(freeSlots.length).fill(GENERAL);
  const dataAt = freeSlots.flatMap((slot, i) => (slot < DATA_SLOTS ? [i] : []));
  const data = candidates.filter((c) => c.category !== 'noLog').slice(0, dataAt.length);
  data.forEach((c, i) => { out[dataAt[i]] = c; });
  const noLog = candidates.find((c) => c.category === 'noLog');
  if (noLog && data.length < dataAt.length) out[dataAt[dataAt.length - 1]] = noLog;
  return out;
}
