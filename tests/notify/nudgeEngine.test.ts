import { createEntry, softDeleteEntry } from '../../src/db/repo/entries';
import { updateSettings } from '../../src/db/repo/settings';
import { nudgeLog } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import { addDays, toISTDate, toISTHourMinute } from '../../src/lib/dates';
import { presetId } from '../../src/lib/ids';
import { refreshCatalog } from '../../src/notify/behavior/catalog';
import { runNudges } from '../../src/notify/behavior/engine';
import { createTestDb } from '../db/testDb';
import catalog from '../../server/nudges.json';

const food = presetId('u1', 'cat:food');
const cash = presetId('u1', 'mode:cash');
const half = () => 0.5; // slots at 11:00, 15:00, 19:00 IST
/** IST wall clock → instant. */
const ist = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+05:30`);
const D = '2026-12-09';

function fake() {
  const live = new Map<string, { body: string; at: Date }>();
  return {
    live,
    cancel: jest.fn(async (id: string) => void live.delete(id)),
    schedule: jest.fn(async (id: string, _title: string, body: string, trigger: unknown) => void live.set(id, { body, at: trigger as Date })),
  };
}

let db: ReturnType<typeof createTestDb>;
beforeEach(async () => {
  db = createTestDb();
  seedPresets(db, 'u1');
  updateSettings(db, 'u1', { onboarded: 1 });
  await refreshCatalog(db, 'x', jest.fn().mockResolvedValue({ ok: true, json: async () => catalog }) as unknown as typeof fetch);
});

const spend = (rupees: number, day = D) =>
  createEntry(db, 'u1', { type: 'expense', amountRupees: rupees, occurredAt: ist(day, '12:00'), categoryId: food, paymentModeId: cash });
const rows = (day: string) => db.select().from(nudgeLog).all().filter((r) => r.istDate === day).sort((a, b) => a.slot - b.slot);
const cats = (day: string) => rows(day).map((r) => r.category);

test('first run plans 21 nudges inside 09:00-21:00, at least 30 minutes apart', async () => {
  for (const random of [() => 0, () => 0.999999, (() => { let i = 0; return () => (i++ % 2 ? 0 : 0.999999); })()]) {
    db.delete(nudgeLog).run();
    const s = fake();
    await runNudges(db, 'u1', ist(D, '08:00'), s, random);
    expect(s.live.size).toBe(21);
    for (let d = 0; d < 7; d++) {
      const day = addDays(D, d);
      const at = [0, 1, 2].map((slot) => s.live.get(`nudge:${day}:${slot}`)!.at);
      for (const t of at) {
        expect(toISTDate(t)).toBe(day);
        expect(toISTHourMinute(t) >= '09:00' && toISTHourMinute(t) <= '21:00').toBe(true);
      }
      for (let i = 1; i < 3; i++) expect(at[i].getTime() - at[i - 1].getTime()).toBeGreaterThanOrEqual(30 * 60_000);
    }
  }
});

test('re-runs, including two at once, keep the same times and one notification per slot', async () => {
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  const before = [...s.live].map(([id, v]) => `${id}@${v.at.toISOString()}`).sort();
  await Promise.all([runNudges(db, 'u1', ist(D, '08:05'), s), runNudges(db, 'u1', ist(D, '08:05'), s)]);
  expect([...s.live].map(([id, v]) => `${id}@${v.at.toISOString()}`).sort()).toEqual(before);
  expect(db.select().from(nudgeLog).all()).toHaveLength(21);
});

test('a re-run with nothing changed schedules nothing; changed text or wiped data schedules again', async () => {
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  s.schedule.mockClear();
  await runNudges(db, 'u1', ist(D, '08:05'), s, half);
  expect(s.schedule).not.toHaveBeenCalled();
  spend(50); // today's noLog nudge no longer applies
  await runNudges(db, 'u1', ist(D, '08:10'), s, half);
  expect(s.schedule).toHaveBeenCalled();
  // Signing out cancels every notification and clears the log: all must be queued afresh.
  db.delete(nudgeLog).run();
  s.live.clear();
  await runNudges(db, 'u1', ist(D, '08:15'), s, half);
  expect(s.live.size).toBe(21);
});

test('the same line with a new amount is scheduled again', async () => {
  const s = fake();
  spend(100, addDays(D, -1));
  spend(900);
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  const before = rows(D)[0];
  spend(300);
  await runNudges(db, 'u1', ist(D, '08:05'), s, half);
  expect(rows(D)[0]).toEqual(before);
  expect(s.live.get(`nudge:${D}:0`)!.body).toContain('₹1,200');
});

test('nothing is scheduled in the past', async () => {
  const s = fake();
  await runNudges(db, 'u1', ist(D, '16:00'), s, half);
  expect(s.live.size).toBe(19);
  for (const v of s.live.values()) expect(v.at.getTime()).toBeGreaterThan(ist(D, '16:00').getTime());
});

test('noLog fills the second data slot, never the general slot; saving an expense replaces it', async () => {
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(cats(D)).toEqual(['general', 'noLog', 'general']);
  expect(cats(addDays(D, 3))).toEqual(['general', 'noLog', 'general']);
  spend(50);
  await runNudges(db, 'u1', ist(D, '12:00'), s, half);
  expect(cats(D)).toEqual(['general', 'general', 'general']);
  expect(catalog.en.general).toContain(s.live.get(`nudge:${D}:1`)!.body);
});

test('a fired category does not repeat that day, even after delete and re-add', async () => {
  const s = fake();
  spend(100, addDays(D, -1));
  const big = spend(900);
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(cats(D)[0]).toBe('overspend');
  expect(s.live.get(`nudge:${D}:0`)!.body).toContain('₹900');
  softDeleteEntry(db, big.id);
  spend(900);
  await runNudges(db, 'u1', ist(D, '12:00'), s, half);
  expect(cats(D).slice(1)).not.toContain('overspend');
});

test('lowBalance skips the day after it fired', async () => {
  updateSettings(db, 'u1', { balanceEnabled: 1, openingBalanceRupees: 100, balanceStartDate: '2026-12-01' });
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(cats(D)[0]).toBe('lowBalance');
  await runNudges(db, 'u1', ist(addDays(D, 1), '08:00'), s, half);
  expect(cats(addDays(D, 1))).not.toContain('lowBalance');
  await runNudges(db, 'u1', ist(addDays(D, 2), '08:00'), s, half);
  expect(cats(addDays(D, 2))[0]).toBe('lowBalance');
});

test('lines are used one by one and continue after what has fired', async () => {
  const s = fake();
  spend(50);
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(rows(D).map((r) => r.lineIndex)).toEqual([0, 1, 2]);
  await runNudges(db, 'u1', ist(D, '15:00'), s, half);
  expect(rows(D).map((r) => r.lineIndex)).toEqual([0, 1, 2]);
});

test('language change rewrites pending text', async () => {
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  updateSettings(db, 'u1', { language: 'gu' });
  await runNudges(db, 'u1', ist(D, '08:05'), s, half);
  expect(catalog.gu.general).toContain(s.live.get(`nudge:${D}:0`)!.body);
});

test('not onboarded cancels every pending nudge and schedules nothing', async () => {
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  updateSettings(db, 'u1', { onboarded: 0 });
  s.schedule.mockClear();
  await runNudges(db, 'u1', ist(D, '08:05'), s, half);
  expect(s.live.size).toBe(0);
  expect(s.schedule).not.toHaveBeenCalled();
  expect(s.cancel).toHaveBeenCalledWith('daily-reminder');
});

test('no cached messages: nothing scheduled; no body ever has a raw placeholder', async () => {
  const empty = createTestDb();
  updateSettings(empty, 'u1', { onboarded: 1 });
  const none = fake();
  await runNudges(empty, 'u1', ist(D, '08:00'), none, half);
  expect(none.schedule).not.toHaveBeenCalled();

  updateSettings(db, 'u1', { balanceEnabled: 1, openingBalanceRupees: 0, balanceStartDate: '2026-12-01' });
  for (let d = 0; d < 3; d++) spend(10, addDays(D, -d));
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(cats(D)).toContain('milestone');
  for (const v of s.live.values()) expect(v.body).not.toContain('{{');
});

test('a slot that failed to schedule is not recorded as sent', async () => {
  const s = fake();
  s.schedule.mockRejectedValueOnce(new Error('denied'));
  await expect(runNudges(db, 'u1', ist(D, '08:00'), s, half)).rejects.toThrow('denied');
  expect(db.select().from(nudgeLog).all()).toEqual([]);
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(s.live.size).toBe(21);
});

test('at most 3 nudges a day, with the third always general', async () => {
  updateSettings(db, 'u1', { balanceEnabled: 1, openingBalanceRupees: 0, balanceStartDate: '2026-12-01' });
  for (let d = 0; d < 3; d++) spend(900, addDays(D, -d)); // low balance + overspend + milestone all apply
  const s = fake();
  await runNudges(db, 'u1', ist(D, '08:00'), s, half);
  expect(rows(D)).toHaveLength(3);
  expect(cats(D)[2]).toBe('general');
  expect(cats(D).slice(0, 2).every((c) => c !== 'general' && c !== 'noLog')).toBe(true);
});
