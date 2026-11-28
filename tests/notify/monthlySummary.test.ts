import { createEntry } from '../../src/db/repo/entries';
import { getSettings, updateSettings } from '../../src/db/repo/settings';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { rescheduleMonthlySummary } from '../../src/notify/monthlySummary';
import { istTimeToLocal, scheduleDailyReminder } from '../../src/notify/reminder';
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

test('reschedules this month with fresh totals at 1st-of-next-month 09:00 IST', async () => {
  createEntry(db, 'u1', {
    type: 'expense', amountPaise: 32000, occurredAt: new Date('2026-11-28T06:00:00Z'),
    categoryId: presetId('u1', 'cat:food'), paymentModeId: presetId('u1', 'mode:cash'),
  });
  const s = fake();
  await rescheduleMonthlySummary(db, 'u1', new Date('2026-11-28T08:00:00Z'), s);
  expect(s.cancel).toHaveBeenCalledWith('monthly-summary:2026-11');
  expect(s.schedule).toHaveBeenCalledTimes(1);
  const [id, , body, trigger] = s.schedule.mock.calls[0];
  expect(id).toBe('monthly-summary:2026-11');
  expect(body).toBe('November: spent ₹320.00, earned ₹0.00, overspent ₹320.00. Top: Food & Dining');
  expect((trigger as Date).toISOString()).toBe('2026-12-01T03:30:00.000Z');
});

test('on the 1st before 09:00 IST the previous month (still pending) is refreshed too', async () => {
  const s = fake();
  await rescheduleMonthlySummary(db, 'u1', new Date('2026-11-30T20:00:00Z'), s); // 1 Dec 01:30 IST
  expect(s.schedule.mock.calls.map((c) => c[0])).toEqual(['monthly-summary:2026-11', 'monthly-summary:2026-12']);
});

test('summaryEnabled 0 → cancel called, schedule not called', async () => {
  updateSettings(db, 'u1', { summaryEnabled: 0 });
  const s = fake();
  await rescheduleMonthlySummary(db, 'u1', new Date('2026-11-28T08:00:00Z'), s);
  expect(s.cancel).toHaveBeenCalledWith('monthly-summary:2026-11');
  expect(s.schedule).not.toHaveBeenCalled();
});

test('daily reminder: IST time converted to device-local (UTC in tests); disabled only cancels', async () => {
  expect(istTimeToLocal('21:30', new Date('2026-11-28T08:00:00Z'))).toEqual({ hour: 16, minute: 0 });
  const s = fake();
  await scheduleDailyReminder(getSettings(db, 'u1'), s);
  expect(s.cancel).toHaveBeenCalledWith('daily-reminder');
  expect(s.schedule).toHaveBeenCalledWith('daily-reminder', expect.any(String), expect.any(String), { hour: 16, minute: 0 });

  const off = fake();
  await scheduleDailyReminder(updateSettings(db, 'u1', { reminderEnabled: 0 }), off);
  expect(off.cancel).toHaveBeenCalledWith('daily-reminder');
  expect(off.schedule).not.toHaveBeenCalled();
});
