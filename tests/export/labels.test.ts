import * as XLSX from 'xlsx';
import { toCsv } from '../../src/export/csv';
import { exportLabels } from '../../src/export/labels';
import { toPdfHtml } from '../../src/export/pdf';
import { buildExportRows } from '../../src/export/rows';
import { toXlsxBase64 } from '../../src/export/xlsx';
import { cat, entry, mode } from './fixtures';

const gu = exportLabels('gu');
const rows = buildExportRows([entry('a', '2026-11-28T08:10:00.000Z')], [cat('c1', 'Food')], [mode('m1', 'Cash')], gu);
const sum = { expenseRupees: 32000, incomeRupees: 0 };

test('rows are marked by side, not by a translated label', () => {
  expect(rows[0].income).toBe(false);
});

test('CSV headings follow the language', () => {
  expect(toCsv(rows, gu)).toContain('તારીખ,સમય,કેટેગરી,');
});

test('PDF labels follow the language', () => {
  const html = toPdfHtml(rows, sum, 'x', gu);
  expect(html).toContain('કુલ ખર્ચ');
  expect(html).toContain('કેટેગરી પ્રમાણે ખર્ચ');
  expect(html).toContain('lang="gu"');
});

test('XLSX sheet names, header and summary follow the language', () => {
  const wb = XLSX.read(toXlsxBase64(rows, sum, 'x', gu), { type: 'base64' });
  expect(wb.SheetNames).toEqual(['ખાતાવહી', 'સારાંશ']);
  expect(wb.Sheets['ખાતાવહી'].A6.v).toBe('તારીખ');
  expect(wb.Sheets['સારાંશ'].A3.v).toBe('કુલ આવક');
});
