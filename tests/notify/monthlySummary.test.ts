import { createEntry, softDeleteEntry } from '../../src/db/repo/entries';
import { updateSettings } from '../../src/db/repo/settings';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { rescheduleMonthlySummary, summaryId, summaryMonth } from '../../src/notify/monthlySummary';
import type { Scheduler } from '../../src/notify/scheduler';
import { createTestDb } from '../db/testDb';

const fake = () => {
  const s = { cancel: jest.fn().mockResolvedValue(undefined), schedule: jest.fn().mockResolvedValue(undefined) };
  return s as typeof s & Scheduler;
};

let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, 'u1');
});

const spend = (iso: string) => createEntry(db, 'u1', {
  type: 'expense', amountRupees: 32000, occurredAt: new Date(iso),
  categoryId: presetId('u1', 'cat:food'), paymentModeId: presetId('u1', 'mode:cash'),
});

test('schedules this month for the 1st of the next at 09:00 IST, without amounts', async () => {
  spend('2026-11-28T06:00:00Z');
  const s = fake();
  await rescheduleMonthlySummary(db, new Date('2026-11-28T08:00:00Z'), s);
  expect(s.cancel).toHaveBeenCalledWith('monthly-summary:2026-11');
  expect(s.schedule.mock.calls).toEqual([
    ['monthly-summary:2026-11', 'November summary', 'Your whole month, in one glance.', new Date('2026-12-01T03:30:00.000Z')],
  ]);
});

test('on the 1st before 09:00 IST the previous month (still pending) is refreshed too', async () => {
  spend('2026-11-28T06:00:00Z');
  spend('2026-11-30T19:00:00Z'); // 1 Dec 00:30 IST
  const s = fake();
  await rescheduleMonthlySummary(db, new Date('2026-11-30T20:00:00Z'), s); // 1 Dec 01:30 IST
  expect(s.schedule.mock.calls.map((c) => c[0])).toEqual(['monthly-summary:2026-11', 'monthly-summary:2026-12']);
});

test('always on: still scheduled when the saved value is 0 (#103)', async () => {
  updateSettings(db, 'u1', { summaryEnabled: 0 });
  spend('2026-11-28T06:00:00Z');
  const s = fake();
  await rescheduleMonthlySummary(db, new Date('2026-11-28T08:00:00Z'), s);
  expect(s.schedule).toHaveBeenCalledTimes(1);
});

test('a month with no entries sends nothing; deleting the last entry cancels it (#103)', async () => {
  const e = spend('2026-11-28T06:00:00Z');
  softDeleteEntry(db, e.id);
  const s = fake();
  await rescheduleMonthlySummary(db, new Date('2026-11-28T08:00:00Z'), s);
  expect(s.cancel).toHaveBeenCalledWith('monthly-summary:2026-11');
  expect(s.schedule).not.toHaveBeenCalled();
});

test('summaryMonth reads the month back from the id, and only from a summary id', () => {
  expect(summaryMonth(summaryId('2026-12'))).toBe('2026-12');
  for (const id of ['nudge:2026-12-01:0', 'monthly-summary:2026-13', 'monthly-summary:', '2026-12']) expect(summaryMonth(id)).toBeNull();
});
