import * as XLSX from 'xlsx';
import { buildWorkbook, toXlsxBase64 } from '../../src/export/xlsx';
import { row, salary } from './fixtures';

const sum = { expenseRupees: 333, incomeRupees: 1000 };
const rows = [salary, row, { ...row, category: 'Fuel', amount: '13', note: '=1+1' }];
const read = () => XLSX.read(toXlsxBase64(rows, sum, 'Nov 2026'), { type: 'base64', cellNF: true });
const grid = (ws: XLSX.WorkSheet) => XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

test('Ledger has income left and expense right, with numeric amounts and totals', () => {
  const g = grid(read().Sheets.Ledger);
  expect(g[0][0]).toBe('Hisaab · Nov 2026');
  expect(g[4][0]).toBe('INCOME');
  expect(g[4][7]).toBe('EXPENSE');
  expect(g[5].slice(0, 7)).toEqual(['Date', 'Time', 'Category', 'Note', 'Paid by', 'Amount (INR)', '']);
  expect(g[6]).toEqual(['28 Nov 2026', '1:40 PM', 'Salary', '', 'UPI', 1000, '', '28 Nov 2026', '1:40 PM', 'Food', '', 'UPI', 320]);
  expect(g[8][0]).toBe('Total');
  expect(g[8][5]).toBe(1000);
  expect(g[8][12]).toBe(333);
  expect(read().Sheets.Ledger.M7.z).toBe('#,##0');
});

test('notes stay strings, never formulas', () => {
  const k = read().Sheets.Ledger.K8;
  expect(k).toMatchObject({ t: 's', v: '=1+1' });
  expect(k.f).toBeUndefined();
});

test('Summary has totals, net and category totals for both sides', () => {
  const wb = read();
  expect(wb.SheetNames).toEqual(['Ledger', 'Summary']);
  const g = grid(wb.Sheets.Summary);
  expect(g).toContainEqual(['Total expense', 333]);
  expect(g).toContainEqual(['Net', 667]);
  expect(g).toContainEqual(['Food', 320]);
  expect(g).toContainEqual(['Fuel', 13]);
  expect(g).toContainEqual(['Salary', 1000]);
});

test('block headers carry the income and expense colours', () => {
  const ws = buildWorkbook(rows, sum, 'Nov 2026').Sheets.Ledger;
  expect(ws.A5.s.fill.fgColor.rgb).toBe('00774B');
  expect(ws.H5.s.fill.fgColor.rgb).toBe('D21C45');
});
