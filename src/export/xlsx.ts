import * as XLSX from 'xlsx';
import { EN_LABELS, type ExportLabels } from './labels';
import { headerCells, rowCells, type ExportRow, type ExportSummary } from './rows';

const rupees = (paise: number) => paise / 100; // display value of a numeric cell only
const AMOUNT_FMT = '0.00';

/** Number cells in `col` (0-based) show two decimals: 320 → 320.00. */
function fmtColumn(ws: XLSX.WorkSheet, col: number) {
  const range = XLSX.utils.decode_range(ws['!ref'] ?? 'A1');
  for (let r = range.s.r; r <= range.e.r; r++) {
    const c = ws[XLSX.utils.encode_cell({ r, c: col })];
    if (c?.t === 'n') c.z = AMOUNT_FMT;
  }
}

/** Workbook as base64: "Entries" (amount as a number cell) + "Summary". Strings stay strings (no formulas). */
export function toXlsxBase64(rows: ExportRow[], summary: ExportSummary, L: ExportLabels = EN_LABELS): string {
  const entries = XLSX.utils.aoa_to_sheet([
    headerCells(rows, L),
    ...rows.map((r) => rowCells(r).map((c, i) => (i === 5 ? Number(c) : c))),
  ]);
  const sum = XLSX.utils.aoa_to_sheet([
    [L.totalExpense, rupees(summary.expensePaise)],
    [L.totalIncome, rupees(summary.incomePaise)],
    [L.net, rupees(summary.incomePaise - summary.expensePaise)],
  ]);
  fmtColumn(entries, 5);
  fmtColumn(sum, 1);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, entries, L.sheetEntries);
  XLSX.utils.book_append_sheet(wb, sum, L.sheetSummary);
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}
