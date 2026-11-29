import { formatINR, parseRupeesToPaise } from '../lib/money';
import { EN_LABELS, type ExportLabels } from './labels';
import { headerCells, rowCells, type ExportRow, type ExportSummary } from './rows';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** HTML for expo-print. Every interpolated value is escaped, so notes never render as markup. */
export function toPdfHtml(rows: ExportRow[], summary: ExportSummary, rangeLabel: string, L: ExportLabels = EN_LABELS): string {
  const net = summary.incomePaise - summary.expensePaise;
  const totals: [string, string][] = [
    [L.totalExpense, formatINR(summary.expensePaise)],
    [L.totalIncome, formatINR(summary.incomePaise)],
    [L.net, (net < 0 ? '−' : '') + formatINR(Math.abs(net))],
  ];
  const tr = (cells: string[], tag: 'td' | 'th') => `<tr>${cells.map((c) => `<${tag}>${esc(c)}</${tag}>`).join('')}</tr>`;
  const amountCol = (r: ExportRow) => rowCells(r).map((c, i) => (i === 5 ? formatINR(parseRupeesToPaise(c) ?? 0) : c));
  return `<!doctype html><html lang="${L.lang}"><head><meta charset="utf-8"><style>
body{font-family:sans-serif;font-size:11px;color:#111}h1{font-size:18px;margin:0}p{margin:4px 0 12px;color:#555}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px;text-align:left;vertical-align:top}
th{background:#eee}td:nth-child(6){text-align:right;white-space:nowrap}.sum{width:auto;margin-bottom:16px}
td{white-space:pre-wrap;word-break:break-word}
</style></head><body><h1>Hisaab</h1><p>${esc(rangeLabel)}</p>
<table class="sum">${totals.map((t) => tr(t, 'td')).join('')}</table>
<table>${tr(headerCells(rows, L), 'th')}${rows.map((r) => tr(amountCol(r), 'td')).join('')}</table></body></html>`;
}
