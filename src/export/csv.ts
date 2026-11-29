import { EN_LABELS, type ExportLabels } from './labels';
import { headerCells, rowCells, type ExportRow } from './rows';

/** Spreadsheet apps run cells starting with these as formulas; a leading ' makes them text. */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(v: string): string {
  const s = FORMULA_START.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** RFC 4180 CSV with CRLF and a UTF-8 BOM (so Excel shows ₹ and Gujarati). */
export function toCsv(rows: ExportRow[], L: ExportLabels = EN_LABELS): string {
  return '﻿' + [headerCells(rows, L), ...rows.map(rowCells)].map((r) => r.map(cell).join(',') + '\r\n').join('');
}
