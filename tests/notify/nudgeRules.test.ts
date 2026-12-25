import { upsertBudget } from '../../src/db/repo/budgets';
import { createEntry, softDeleteEntry } from '../../src/db/repo/entries';
import { updateSettings } from '../../src/db/repo/settings';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { evaluate } from '../../src/notify/behavior/rules';
import { createTestDb } from '../db/testDb';

const food = presetId('u1', 'cat:food');
const cash = presetId('u1', 'mode:cash');
let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, 'u1');
});

/** Noon IST on an IST day. */
const noon = (day: string) => new Date(`${day}T06:30:00Z`);
const add = (day: string, rupees: number, type: 'expense' | 'income' = 'expense') =>
  createEntry(db, 'u1', { type, amountRupees: rupees, occurredAt: noon(day), categoryId: food, paymentModeId: cash });
const get = (day: string, category: string) => evaluate(db, 'u1', noon(day)).find((c) => c.category === category);
const track = (openingBalanceRupees: number) =>
  updateSettings(db, 'u1', { balanceEnabled: 1, openingBalanceRupees, balanceStartDate: '2026-11-01' });

// 2026-12-09 is a Wednesday.
test('noLog until an expense is dated today; income alone and a deleted expense do not count', () => {
  add('2026-12-09', 100, 'income');
  expect(get('2026-12-09', 'noLog')).toEqual({ category: 'noLog', values: {} });
  const e = add('2026-12-09', 50);
  expect(get('2026-12-09', 'noLog')).toBeUndefined();
  softDeleteEntry(db, e.id);
  expect(get('2026-12-09', 'noLog')).toBeDefined();
});

test('an entry at 23:50 IST counts for that IST day on a UTC phone', () => {
  createEntry(db, 'u1', { type: 'expense', amountRupees: 50, occurredAt: new Date('2026-12-09T18:20:00Z'), categoryId: food, paymentModeId: cash });
  expect(evaluate(db, 'u1', new Date('2026-12-09T18:25:00Z')).map((c) => c.category)).not.toContain('noLog');
});

test('overspend needs twice the average and at least 500', () => {
  for (let d = 1; d <= 8; d++) add(`2026-12-0${d}`, 100);
  add('2026-12-09', 499);
  expect(get('2026-12-09', 'overspend')).toBeUndefined();
  add('2026-12-09', 1);
  expect(get('2026-12-09', 'overspend')?.values).toEqual({ amount: '₹500' });
});

test('overspend stays quiet under twice the average, and with no history', () => {
  add('2026-12-09', 5000);
  expect(get('2026-12-09', 'overspend')).toBeUndefined();
  add('2026-12-08', 3000);
  expect(get('2026-12-09', 'overspend')).toBeUndefined();
});

test('lowBalance: 3 days of average spend or less', () => {
  for (let d = 1; d <= 8; d++) add(`2026-12-0${d}`, 1000);
  track(11001); // 11001 - 8000 = 3001 left, average 1000
  expect(get('2026-12-09', 'lowBalance')).toBeUndefined();
  track(11000);
  expect(get('2026-12-09', 'lowBalance')?.values).toEqual({ amount: '₹3,000' });
});

test('lowBalance: under 7 days of history uses the 500 floor', () => {
  add('2026-12-08', 1000);
  track(1500); // 500 left
  expect(get('2026-12-09', 'lowBalance')).toBeUndefined();
  track(1499);
  expect(get('2026-12-09', 'lowBalance')?.values).toEqual({ amount: '₹499' });
});

test('lowBalance: no amount at zero or below, nothing when tracking is off', () => {
  add('2026-12-08', 1000);
  expect(get('2026-12-09', 'lowBalance')).toBeUndefined();
  track(1000);
  expect(get('2026-12-09', 'lowBalance')?.values).toEqual({});
  track(0);
  expect(get('2026-12-09', 'lowBalance')?.values).toEqual({});
});

test('milestone: logging streak of 3', () => {
  add('2026-12-07', 10);
  add('2026-12-08', 10);
  expect(get('2026-12-09', 'milestone')).toBeUndefined();
  add('2026-12-09', 10);
  expect(get('2026-12-09', 'milestone')).toEqual({ category: 'milestone', values: { days: 3 }, key: 'streak:3:2026-12-07' });
});

test('milestone: month closed with savings, on the 1st only, without the amount (#103)', () => {
  add('2026-11-10', 5000, 'income');
  add('2026-11-11', 3800);
  expect(get('2026-12-01', 'milestone')).toEqual({ category: 'milestone', values: {}, key: 'month:2026-11' });
  expect(get('2026-12-02', 'milestone')).toBeUndefined();
});

test('milestone: last week within 7 days share of the overall budget, on Monday', () => {
  upsertBudget(db, 'u1', null, 3100); // December: 100 a day, 700 a week
  add('2026-12-08', 700);
  expect(get('2026-12-14', 'milestone')).toEqual({ category: 'milestone', values: {}, key: 'week:2026-12-07' });
  add('2026-12-09', 1);
  expect(get('2026-12-14', 'milestone')).toBeUndefined();
});

test('order is lowBalance, overspend, noLog, milestone', () => {
  for (let d = 1; d <= 8; d++) add(`2026-12-0${d}`, 100);
  track(800); // nothing left
  expect(evaluate(db, 'u1', noon('2026-12-09')).map((c) => c.category)).toEqual(['lowBalance', 'noLog']);
  add('2026-12-09', 600);
  expect(evaluate(db, 'u1', noon('2026-12-09')).map((c) => c.category)).toEqual(['lowBalance', 'overspend']);
});
