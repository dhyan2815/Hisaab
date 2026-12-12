import { EN_LABELS, type ExportLabels } from './labels';
import { ledgerGrid, type Cell, type ExportRow } from './rows';

/** Spreadsheet apps run cells starting with these as formulas; a leading ' makes them text. */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(v: Cell): string {
  if (typeof v === 'number') return String(v); // our own amounts: a negative net must stay a number
  const s = FORMULA_START.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** RFC 4180 CSV with CRLF and a UTF-8 BOM (so Excel shows ₹ and Gujarati). Income block left, expense right. */
export function toCsv(rows: ExportRow[], L: ExportLabels = EN_LABELS): string {
  const g = ledgerGrid(rows, L);
  const lines = [g.title, g.head, ...g.body, g.blank, g.totals(L.totalIncome, L.totalExpense), g.net];
  return '\uFEFF' + lines.map((r) => r.map(cell).join(',') + '\r\n').join('');
}
