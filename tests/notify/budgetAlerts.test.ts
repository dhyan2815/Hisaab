import { upsertBudget } from '../../src/db/repo/budgets';
import { createEntry, softDeleteEntry } from '../../src/db/repo/entries';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { checkBudgetAlerts } from '../../src/notify/budgetAlerts';
import { createTestDb } from '../db/testDb';

const food = presetId('u1', 'cat:food');
const cash = presetId('u1', 'mode:cash');
const spend = (db: ReturnType<typeof createTestDb>, rupees: number, at: string) =>
  createEntry(db, 'u1', { type: 'expense', amountRupees: rupees, occurredAt: new Date(at), categoryId: food, paymentModeId: cash });

let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, 'u1');
});

test('Review Focus 4: a threshold fires once per budget per month, even after delete + re-add', async () => {
  const notify = jest.fn().mockResolvedValue(undefined);
  upsertBudget(db, 'u1', null, 100000);
  const nov = new Date('2026-11-28T08:00:00Z');

  const first = spend(db, 85000, '2026-11-28T06:00:00Z');
  await checkBudgetAlerts(db, 'u1', nov, notify);
  expect(notify).toHaveBeenCalledTimes(1);

  softDeleteEntry(db, first.id);
  await checkBudgetAlerts(db, 'u1', nov, notify);
  spend(db, 85000, '2026-11-28T07:00:00Z');
  await checkBudgetAlerts(db, 'u1', nov, notify);
  expect(notify).toHaveBeenCalledTimes(1);

  // Next IST month: 1 Dec 00:30 IST = 30 Nov 19:00 UTC.
  spend(db, 85000, '2026-11-30T19:00:00Z');
  await checkBudgetAlerts(db, 'u1', new Date('2026-11-30T19:30:00Z'), notify);
  expect(notify).toHaveBeenCalledTimes(2);
});

test('crossing 100% in one save sends 80 and 100; category budget only counts its category', async () => {
  const notify = jest.fn().mockResolvedValue(undefined);
  upsertBudget(db, 'u1', food, 10000);
  upsertBudget(db, 'u1', presetId('u1', 'cat:fuel'), 10000);
  spend(db, 12000, '2026-11-28T06:00:00Z');
  await checkBudgetAlerts(db, 'u1', new Date('2026-11-28T08:00:00Z'), notify);
  expect(notify).toHaveBeenCalledTimes(2);
  expect(notify.mock.calls.map(([title]) => title)).toEqual([expect.stringContaining('Food'), expect.stringContaining('Food')]);
});

test('previous-month spend does not count', async () => {
  const notify = jest.fn().mockResolvedValue(undefined);
  upsertBudget(db, 'u1', null, 100000);
  spend(db, 90000, '2026-10-31T06:00:00Z');
  await checkBudgetAlerts(db, 'u1', new Date('2026-11-28T08:00:00Z'), notify);
  expect(notify).not.toHaveBeenCalled();
});
