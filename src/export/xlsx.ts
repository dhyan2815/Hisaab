import * as XLSX from 'xlsx-js-style';
import { PALETTE } from '../theme/tokens';
import { EN_LABELS, type ExportLabels } from './labels';
import { byCategory, ledgerGrid, sides, type Cell, type ExportRow, type ExportSummary } from './rows';

const AMOUNT_FMT = '#,##0';
const C = PALETTE.light;
const hex = (c: string) => c.slice(1);
const fill = (c: string) => ({ patternType: 'solid', fgColor: { rgb: hex(c) } });
const bold = (color: string, sz = 11) => ({ bold: true, sz, color: { rgb: hex(color) } });

const STYLE = {
  title: { fill: fill(PALETTE.dark.ground), font: bold(PALETTE.dark.ink, 16) },
  head: { fill: fill(C.primary), font: bold(C.onPrimary) },
  income: { fill: fill(C.income), font: bold('#FFFFFF') },
  expense: { fill: fill(C.expense), font: bold('#FFFFFF') },
  zebra: { fill: fill(C.ground) },
  total: { fill: fill(C.primaryContainer), font: bold(C.ink) },
  label: { fill: fill(C.container), font: { color: { rgb: hex(C.muted) } } },
  in: { font: { color: { rgb: hex(C.income) } } },
  ex: { font: { color: { rgb: hex(C.expense) } } },
};

/** Merges `style` into the cells of row `r` (0-based), columns [from, to). Numbers get grouping: 1000 → 1,000. */
function paint(ws: XLSX.WorkSheet, r: number, from: number, to: number, style: object) {
  for (let c = from; c < to; c++) {
    const cell = ws[XLSX.utils.encode_cell({ r, c })];
    if (!cell) continue;
    cell.s = { ...cell.s, ...JSON.parse(JSON.stringify(style)) }; // copy: the writer mutates style objects
    if (cell.t === 'n') cell.z = AMOUNT_FMT;
  }
}

function ledgerSheet(rows: ExportRow[], summary: ExportSummary, rangeLabel: string, L: ExportLabels, note: string) {
  const g = ledgerGrid(rows, L);
  const w = g.width;
  const all = w * 2 + 1;
  const pad = (label: string, value: number): Cell[] => [label, ...Array(w - 2).fill(''), value];
  const aoa: Cell[][] = [
    [`Hisaab · ${rangeLabel}`, ...Array(all - 1).fill('')],
    [...pad(L.totalIncome, summary.incomeRupees), '', ...pad(L.totalExpense, summary.expenseRupees)],
    pad(L.net, summary.incomeRupees - summary.expenseRupees),
    note ? [note, ...Array(all - 1).fill('')] : [],
    g.title,
    g.head,
    ...g.body,
    g.totals(L.total, L.total),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const merge = (r: number, c: number, len: number) => ({ s: { r, c }, e: { r, c: c + len - 1 } });
  ws['!merges'] = [merge(0, 0, all), merge(1, 0, w - 1), merge(1, w + 1, w - 1), merge(2, 0, w - 1), ...(note ? [merge(3, 0, all)] : []), merge(4, 0, w), merge(4, w + 1, w)];
  // Date, Category, Note, Paid by, (Account), Amount
  const widths = [13, 16, 28, 13, ...(w === 6 ? [10] : []), 14].map((wch) => ({ wch }));
  ws['!cols'] = [...widths, { wch: 3 }, ...widths];

  paint(ws, 0, 0, all, STYLE.title);
  const left: [number, object] = [0, STYLE.income];
  const right: [number, object] = [w + 1, STYLE.expense];
  for (const [start, style] of [left, right]) {
    const tone = style === STYLE.income ? STYLE.in : STYLE.ex;
    paint(ws, 1, start, start + w, STYLE.label);
    paint(ws, 1, start + w - 1, start + w, { font: { ...tone.font, bold: true } });
    paint(ws, 4, start, start + w, style);
    paint(ws, 5, start, start + w, STYLE.head);
    g.body.forEach((_, i) => {
      if (i % 2) paint(ws, 6 + i, start, start + w, STYLE.zebra);
      paint(ws, 6 + i, start + w - 1, start + w, tone);
    });
    paint(ws, 6 + g.body.length, start, start + w, STYLE.total);
  }
  paint(ws, 2, 0, w, STYLE.label);
  paint(ws, 2, w - 1, w, { font: { bold: true } });
  paint(ws, 3, 0, 1, { font: bold(C.primary) });
  return ws;
}

function summarySheet(rows: ExportRow[], summary: ExportSummary, L: ExportLabels) {
  const { income, expense } = sides(rows);
  const aoa: Cell[][] = [
    [L.sheetSummary, ''],
    [],
    [L.totalIncome, summary.incomeRupees],
    [L.totalExpense, summary.expenseRupees],
    [L.net, summary.incomeRupees - summary.expenseRupees],
  ];
  const heads: number[] = [];
  for (const [title, list] of [[L.expenseByCategory, expense], [L.incomeByCategory, income]] as const) {
    if (!list.length) continue;
    aoa.push([]);
    heads.push(aoa.length);
    aoa.push([title, L.amount], ...byCategory(list));
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 28 }, { wch: 16 }];
  aoa.forEach((_, r) => paint(ws, r, 0, 2, {}));
  paint(ws, 0, 0, 2, STYLE.title);
  for (const r of [2, 3, 4]) paint(ws, r, 0, 2, STYLE.label);
  paint(ws, 2, 1, 2, { font: { ...STYLE.in.font, bold: true } });
  paint(ws, 3, 1, 2, { font: { ...STYLE.ex.font, bold: true } });
  for (const r of heads) paint(ws, r, 0, 2, STYLE.head);
  return ws;
}

/** "Ledger" (income left, expense right) + "Summary". Strings stay strings (no formulas). */
export function buildWorkbook(rows: ExportRow[], summary: ExportSummary, rangeLabel: string, L: ExportLabels = EN_LABELS, note = ''): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ledgerSheet(rows, summary, rangeLabel, L, note), L.sheetLedger);
  XLSX.utils.book_append_sheet(wb, summarySheet(rows, summary, L), L.sheetSummary);
  return wb;
}

export const toXlsxBase64 = (rows: ExportRow[], summary: ExportSummary, rangeLabel: string, L: ExportLabels = EN_LABELS, note = ''): string =>
  XLSX.write(buildWorkbook(rows, summary, rangeLabel, L, note), { type: 'base64', bookType: 'xlsx' });
