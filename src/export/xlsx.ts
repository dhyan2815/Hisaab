import * as XLSX from 'xlsx';
import { EXPORT_HEADER, rowCells, type ExportRow, type ExportSummary } from './rows';

const rupees = (paise: number) => paise / 100; // display value of a numeric cell only

/** Workbook as base64: "Entries" (amount as a number cell) + "Summary". Strings stay strings (no formulas). */
export function toXlsxBase64(rows: ExportRow[], summary: ExportSummary): string {
  const entries = XLSX.utils.aoa_to_sheet([
    EXPORT_HEADER,
    ...rows.map((r) => rowCells(r).map((c, i) => (i === 5 ? Number(c) : c))),
  ]);
  const sum = XLSX.utils.aoa_to_sheet([
    ['Total expense', rupees(summary.expensePaise)],
    ['Total income', rupees(summary.incomePaise)],
    ['Net', rupees(summary.incomePaise - summary.expensePaise)],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, entries, 'Entries');
  XLSX.utils.book_append_sheet(wb, sum, 'Summary');
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}
