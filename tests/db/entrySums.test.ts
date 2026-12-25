import { createEntry, entryDaySums, entrySums, listEntries, softDeleteEntry, type EntryInput } from '../../src/db/repo/entries';
import { computeBalance, computePotBalances } from '../../src/domain/balance';
import { filterTotal } from '../../src/domain/reports';
import { createTestDb } from './testDb';

const modes = [{ id: 'cash', pot: 'cash' as const, presetKey: null }, { id: 'upi', pot: 'online' as const, presetKey: null }];
const opening = { cashOpeningRupees: 500, cashStartDate: '2026-11-01', onlineOpeningRupees: -200, onlineStartDate: '2026-11-01' };

function filled() {
  const db = createTestDb();
  for (let i = 0; i < 120; i++) {
    const input: EntryInput = {
      type: i % 4 ? 'expense' : 'income', amountRupees: 1 + ((i * 37) % 900), categoryId: `c${i % 5}`, paymentModeId: i % 3 ? 'upi' : 'cash',
      occurredAt: new Date(Date.UTC(2026, 9, 1 + (i % 80), i % 24, 45)), note: null,
    };
    const e = createEntry(db, 'u', input);
    if (i % 11 === 0) softDeleteEntry(db, e.id);
  }
  return db;
}

test.each([{}, { to: '2026-11-15' }, { from: '2026-11-01', type: 'expense' as const }, { categoryIds: ['c1', 'c2'] }, { from: '9999-12-31' }])(
  'totals from SQL match adding up the entries: %j', (filter) => {
    const db = filled();
    const all = listEntries(db, filter);
    const sums = entrySums(db, filter).all();
    expect(computeBalance(10, sums)).toBe(computeBalance(10, all));
    expect(computePotBalances(opening, modes, sums)).toEqual(computePotBalances(opening, modes, all));
    expect(filterTotal(sums)).toEqual(filterTotal(all));
    expect(sums.reduce((n, s) => n + s.count, 0)).toBe(all.length);
  });

test('day totals match adding up the entries of each day and type', () => {
  const db = filled();
  const want: Record<string, number> = {};
  for (const e of listEntries(db)) want[`${e.occurredDate} ${e.type}`] = (want[`${e.occurredDate} ${e.type}`] ?? 0) + e.amountRupees;
  expect(Object.fromEntries(entryDaySums(db).all().map((s) => [`${s.occurredDate} ${s.type}`, s.amountRupees]))).toEqual(want);
});
