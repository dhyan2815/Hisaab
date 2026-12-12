import { PALETTE } from '../theme/tokens';
import { formatINR } from '../lib/money';
import { EN_LABELS, type ExportLabels } from './labels';
import { byCategory, sides, sumRows, type ExportRow, type ExportSummary } from './rows';

const C = PALETTE.light;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const money = (n: number) => (n < 0 ? '−' : '') + formatINR(Math.abs(n));

const css = `@page{margin:24px}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font-family:'Inter Tight',sans-serif;font-size:10px;color:${C.ink}}
:lang(gu){font-family:'Mukta Vaani','Inter Tight',sans-serif}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid ${C.primary};padding-bottom:8px}
h1{font-size:24px;margin:0;color:${C.primary};font-family:'Inter Tight',sans-serif}.muted{color:${C.muted}}
.cards{display:flex;gap:8px;margin:12px 0}.card{flex:1;background:${C.container};border-radius:12px;padding:10px}.card b{display:block;font-size:18px;font-family:'Inter Tight',sans-serif}
.filtered{margin-top:8px;font-weight:700;color:${C.primary}}
.side{float:left;width:49%}.side+.side{float:right}
h2{display:flex;justify-content:space-between;margin:0 0 4px;padding:7px 8px;border-radius:8px;background:${C.container};font-size:12px}
table{width:100%;border-collapse:collapse;table-layout:fixed}tr{break-inside:avoid}
th{text-align:left;color:${C.muted};padding:3px;border-bottom:1px solid ${C.hairline}}
td{padding:4px 3px;border-bottom:1px solid ${C.hairline};vertical-align:top;white-space:pre-wrap;word-break:break-word}
small{display:block;color:${C.muted};font-size:8px}
.num{text-align:right;white-space:nowrap;font-family:'Inter Tight',sans-serif;font-variant-numeric:tabular-nums}.in{color:${C.income}}.ex{color:${C.expense}}
.cats{break-inside:avoid;padding-top:14px}h3{font-size:11px;margin:0 0 6px}
.bar{display:flex;gap:6px;align-items:center;margin:4px 0}.bar span{width:34%;word-break:break-word}.bar i{flex:1}.bar i b{display:block;height:6px;border-radius:6px;background:${C.primary}}.bar em{font-style:normal;font-weight:700;min-width:28%}`;

/**
 * HTML for expo-print: income column left, expense column right, each followed by its category totals (#54).
 * Every interpolated value is escaped, so notes never render as markup. `fontCss` is our own @font-face CSS.
 */
export function toPdfHtml(rows: ExportRow[], summary: ExportSummary, rangeLabel: string, L: ExportLabels = EN_LABELS, fontCss = '', note = ''): string {
  const pots = rows.some((r) => r.pot !== undefined);
  const [date, category, noteHead, paidBy] = L.header;
  const head = `<thead><tr><th style="width:21%">${esc(date)}</th><th style="width:37%">${esc(`${category} / ${noteHead}`)}</th><th style="width:18%">${esc(paidBy)}</th><th class="num">${esc(L.amount)}</th></tr></thead>`;

  const side = (name: string, catTitle: string, tone: 'in' | 'ex', list: ExportRow[]) => {
    const total = sumRows(list);
    const tr = (r: ExportRow) =>
      `<tr><td>${esc(r.date)}</td><td>${esc(r.category)}<small>${esc(r.note)}</small></td>` +
      `<td>${esc(r.paymentMode)}${pots ? `<small>${esc(r.pot ?? '')}</small>` : ''}</td><td class="num ${tone}">${formatINR(Number(r.amount))}</td></tr>`;
    const cats = byCategory(list)
      .map(([c, v]) => `<div class="bar"><span>${esc(c)}</span><i><b style="width:${Math.round((v / total) * 100)}%"></b></i><em class="num">${formatINR(v)}</em></div>`)
      .join('');
    return `<section class="side"><h2 class="${tone}">${esc(name)}<span class="num">${formatINR(total)}</span></h2>
<table>${head}<tbody>${list.map(tr).join('')}</tbody></table>${list.length ? `<div class="cats"><h3>${esc(catTitle)}</h3>${cats}</div>` : ''}</section>`;
  };

  const card = (label: string, value: number, tone = '') => `<div class="card"><span class="muted">${esc(label)}</span><b class="${tone}">${money(value)}</b></div>`;
  const { income, expense } = sides(rows);
  return `<!doctype html><html lang="${L.lang}"><head><meta charset="utf-8"><style>${fontCss}${css}</style></head><body>
<header><div><h1>Hisaab</h1><div class="muted">${esc(rangeLabel)}</div></div><div class="muted">${esc(L.entries(rows.length))}</div></header>
${note ? `<div class="filtered">${esc(note)}</div>` : ''}
<div class="cards">${card(L.totalIncome, summary.incomeRupees, 'in')}${card(L.totalExpense, summary.expenseRupees, 'ex')}${card(L.net, summary.incomeRupees - summary.expenseRupees)}</div>
${side(L.income, L.incomeByCategory, 'in', income)}${side(L.expense, L.expenseByCategory, 'ex', expense)}</body></html>`;
}
