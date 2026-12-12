import { buildExportRows, headerCells, rowCells, summarize } from '../../src/export/rows';
import { EN_LABELS, exportLabels } from '../../src/export/labels';
import { toCsv } from '../../src/export/csv';
import { toPdfHtml } from '../../src/export/pdf';
import { cat, entry, mode } from './fixtures';

const cats = [cat('c1', 'Food'), cat('old', 'Old Category', { hidden: 1 }), cat('sal', 'Salary', { type: 'income' })];
const modes = [mode('m1', 'Cash'), mode('m2', 'Gone', { hidden: 1 })];

test('hidden categories and modes still export their names', () => {
  const r = buildExportRows([entry('e', '2026-11-28T08:10:00.000Z', { categoryId: 'old', paymentModeId: 'm2' })], cats, modes);
  expect(r[0].category).toBe('Old Category');
  expect(r[0].paymentMode).toBe('Gone');
});

test('rows are oldest first with IST date/time, plain amount and side', () => {
  const r = buildExportRows([
    entry('b', '2026-11-28T18:20:00.000Z', { amountRupees: 13, type: 'income', categoryId: 'sal', note: 'hi' }), // 23:50 IST
    entry('a', '2026-11-01T03:30:00.000Z'),
  ], cats, modes);
  expect(r.map((x) => x.amount)).toEqual(['320', '13']);
  expect(r[1]).toEqual({ date: '28 Nov 2026', time: '11:50 PM', income: true, category: 'Salary', paymentMode: 'Cash', amount: '13', note: 'hi' });
});

test('summarize totals expense and income in rupees', () => {
  expect(summarize([entry('a', 'x'), entry('b', 'y', { type: 'income', amountRupees: 99 })])).toEqual({ expenseRupees: 320, incomeRupees: 99 });
});

describe('pots (#19)', () => {
  const pm = [mode('m1', 'Cash', { presetKey: 'cash' }), mode('m2', 'UPI', { presetKey: 'upi' }), mode('m3', 'Purse', { pot: 'cash' })];
  const es = [entry('a', '2026-11-01T03:30:00.000Z', { paymentModeId: 'm1' }), entry('b', '2026-11-02T03:30:00.000Z', { paymentModeId: 'm2' }),
    entry('c', '2026-11-03T03:30:00.000Z', { paymentModeId: 'm3' })];

  test('with pots on, each row carries its localized pot', () => {
    expect(buildExportRows(es, cats, pm, EN_LABELS, { pots: true }).map((r) => r.pot)).toEqual(['Cash', 'Online', 'Cash']);
    expect(buildExportRows(es, cats, pm, exportLabels('gu'), { pots: true }).map((r) => r.pot)).toEqual(['રોકડ', 'ઓનલાઇન', 'રોકડ']);
  });

  test('with pots on, header and cells gain an Account column before the amount', () => {
    const rows = buildExportRows(es, cats, pm, EN_LABELS, { pots: true });
    expect(headerCells(rows, EN_LABELS)).toEqual(['Date', 'Time', 'Category', 'Note', 'Paid by', 'Account', 'Amount (INR)']);
    expect(rowCells(rows[0]).slice(-2)).toEqual(['Cash', '320']);
  });

  test('with pots off, rows, header and cells are unchanged', () => {
    const rows = buildExportRows(es, cats, pm, EN_LABELS);
    expect(rows[0]).not.toHaveProperty('pot');
    expect(headerCells(rows, EN_LABELS)).toEqual([...EN_LABELS.header, EN_LABELS.amount]);
    expect(rowCells(rows[0])).toHaveLength(6);
  });
});
