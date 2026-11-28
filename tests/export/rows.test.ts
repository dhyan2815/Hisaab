import { buildExportRows, summarize } from '../../src/export/rows';
import { cat, entry, mode } from './fixtures';

const cats = [cat('c1', 'Food'), cat('old', 'Old Category', { hidden: 1 }), cat('sal', 'Salary', { type: 'income' })];
const modes = [mode('m1', 'Cash'), mode('m2', 'Gone', { hidden: 1 })];

test('hidden categories and modes still export their names', () => {
  const r = buildExportRows([entry('e', '2026-11-28T08:10:00.000Z', { categoryId: 'old', paymentModeId: 'm2' })], cats, modes);
  expect(r[0].category).toBe('Old Category');
  expect(r[0].paymentMode).toBe('Gone');
});

test('rows are oldest first with IST date/time, plain amount and type label', () => {
  const r = buildExportRows([
    entry('b', '2026-11-28T18:20:00.000Z', { amountPaise: 1250, type: 'income', categoryId: 'sal', note: 'hi' }), // 23:50 IST
    entry('a', '2026-11-01T03:30:00.000Z'),
  ], cats, modes);
  expect(r.map((x) => x.amount)).toEqual(['320.00', '12.50']);
  expect(r[1]).toEqual({ date: '28 Nov 2026', time: '11:50 PM', type: 'Income', category: 'Salary', paymentMode: 'Cash', amount: '12.50', note: 'hi' });
});

test('summarize totals expense and income in paise', () => {
  expect(summarize([entry('a', 'x'), entry('b', 'y', { type: 'income', amountPaise: 99 })])).toEqual({ expensePaise: 32000, incomePaise: 99 });
});
