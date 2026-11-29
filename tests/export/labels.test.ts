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

test('rows use the language for the type label', () => {
  expect(rows[0].type).toBe('ખર્ચ');
});

test('CSV header follows the language', () => {
  expect(toCsv(rows, gu).startsWith('﻿તારીખ,સમય,પ્રકાર,')).toBe(true);
});

test('PDF labels follow the language', () => {
  const html = toPdfHtml(rows, sum, 'x', gu);
  expect(html).toContain('કુલ ખર્ચ');
  expect(html).toContain('lang="gu"');
});

test('XLSX sheet names, header and summary follow the language', () => {
  const wb = XLSX.read(toXlsxBase64(rows, sum, gu), { type: 'base64' });
  expect(wb.SheetNames).toEqual(['એન્ટ્રીઓ', 'સારાંશ']);
  expect(wb.Sheets['એન્ટ્રીઓ'].A1.v).toBe('તારીખ');
  expect(wb.Sheets['સારાંશ'].A1.v).toBe('કુલ ખર્ચ');
});
