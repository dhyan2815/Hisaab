import { formatBalance, formatINR } from '../lib/money';
import { PALETTE, WALLET } from '../theme/tokens';
import { ROSETTE } from '../ui/pocketShape';
import { EN_LABELS, type ExportLabels } from './labels';
import { lineCount, paginate, textWidth, type Block } from './paginate';
import { groupByCategory, sides, sumRows, type ExportRow, type ExportSummary } from './rows';

const C = PALETTE.light;
const DEEP = C.onPrimaryContainer;
const PALE = WALLET.cash[0];
const TINT = '#F1F3FF';

/** A4 in points, for expo-print. In CSS px it is 793 × 1122. */
export const A4 = { width: 595, height: 842 } as const;
/** Android's A4 comes out at 840.96 pt = 1121.28 px. A page any taller spills over and adds a blank one. */
export const PAGE = 1120;
/** Kept free at the bottom of every page: the footer and some air. */
const FOOT = 48;
const HEADER = 221;
/** Where the lists start on page 1 and on later pages, under the header or the strip. */
const TOP = HEADER + 32;
const TOP_NEXT = 26;
const SUM_UP = 86;
const ENTRY = 11.5;
/** Text widths inside the two columns (274 and 416 px), without padding. */
const COL = { income: 257, expense: 399 } as const;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** An amount with a smaller, lighter ₹, so the digits stand out. */
const rich = (n: number) => `<span class="amt">${n < 0 ? '−' : ''}<small>₹</small>${formatINR(Math.abs(n)).slice(1)}</span>`;
/** Amounts are never cut: past `room` characters the type gets smaller instead. */
const fit = (n: number, size: number, room: number) => {
  const len = formatBalance(n).length;
  return len > room ? ` style="font-size:${Math.floor((size * room) / len)}px"` : '';
};

const css = `@page{margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body,h1,p{margin:0}body{font:400 12px/1.4 'Inter Tight','Mukta Vaani',sans-serif;color:${C.ink}}
b,.amt{font-variant-numeric:tabular-nums}.amt{white-space:nowrap}.amt small{font-size:.82em;line-height:1;font-weight:400;opacity:.85;margin-right:.06em}
.page{position:relative;height:${PAGE}px;padding:0 44px;overflow:hidden}.page+.page{break-before:page}
.mdi{font:normal 16px/1 MDI}
.band{position:relative;height:${HEADER}px;margin:0 -44px;padding:32px 44px 0;color:#fff;background:linear-gradient(115deg,${WALLET.ink} 0%,${DEEP} 45%,${C.primary} 100%)}
.band>*{position:relative}.band>.pocket{position:absolute;left:0;top:0}
.bt{display:flex;align-items:center;gap:13px;height:47px}.logo{width:44px;height:44px;border-radius:12px;background:#2C2A6C;box-shadow:0 0 0 1.5px rgba(255,255,255,.35)}.bt>div{flex:1}
.bt h1{font-size:21px;line-height:26px}.bt p{color:${PALE};font-size:12.5px;line-height:18px}.bt .when{flex:none;text-align:right}.when b{display:block;font-size:19px;line-height:26px}
.bn{display:flex;align-items:flex-end;gap:34px;margin-top:22px}.bn .net{line-height:18px;font-size:13px;color:${PALE}}.net .mdi{margin-right:6px;vertical-align:-2px;color:#fff}.bn strong{display:block;font-size:54px;line-height:56px;letter-spacing:-.025em}
.spent{flex:1;padding-bottom:10px}.spent p{font-size:14px;line-height:20px;margin-bottom:8px;color:${PALE}}.spent p b{color:#fff;font-size:17px}
.bar{height:14px;border-radius:7px;background:rgba(255,255,255,.24);overflow:hidden}.bar i{display:block;height:14px;border-radius:7px;background:#FF8AA0}.bar .over{background:#FF5C7A}
.filtered{background:${C.primaryContainer};color:${DEEP};font-weight:700;line-height:17px;margin:0 -44px;padding:9px 44px 34px}
.pair{position:relative;display:flex;gap:16px;margin-top:-26px;padding-bottom:4px}.pc{height:54px;background:#fff;border:1px solid ${C.primaryContainer};border-radius:14px;padding:0 14px;display:flex;align-items:center;gap:9px;font-size:14px;line-height:22px;font-weight:700}
.pc>span{flex:1}.pc b{font-size:20px;letter-spacing:-.01em}.pc .mdi{font-size:14px;color:#fff;width:22px;height:22px;line-height:22px;text-align:center;border-radius:50%}
.in b,b.in{color:${C.income}}.ex b,b.ex{color:${C.expense}}.pc.in .mdi{background:${C.income}}.pc.ex .mdi{background:${C.expense}}
.l{width:274px}.r{width:416px}.cols{display:flex;gap:16px}
.strip{height:12px;margin:0 -44px ${TOP_NEXT - 12}px;background:linear-gradient(90deg,${WALLET.ink},${DEEP} 45%,${C.primary})}
.gh{display:flex;align-items:center;gap:7px;margin-top:12px;padding:7px 10px 7px 7px;border-radius:9px;background:${TINT};color:${DEEP};font-weight:700;font-size:14.5px;line-height:18px}
.gh>span{flex:1;overflow-wrap:anywhere}.gh .mdi{flex:none;width:18px;height:18px;border-radius:5px;background:${C.primary};color:#fff;font-size:13px;line-height:18px;text-align:center}.gh em{font-style:normal;font-weight:400;font-size:12px;line-height:1;margin-left:3px}
.er{display:flex;gap:8px;padding:4px 10px 4px 7px;font-size:${ENTRY}px;line-height:16px}.er .d{flex:none;width:67px;white-space:nowrap}.er .d,.er em{color:${C.muted};font-style:normal}.er .n{flex:1;min-width:0;overflow-wrap:anywhere}.er b{font-weight:400;white-space:nowrap}
.sum{display:flex;gap:12px;margin-top:24px}.sum>div{flex:1;height:62px;border-radius:14px;background:${TINT};padding:8px 16px}.sum>i{align-self:center;font-style:normal;font-size:22px;color:${C.muted}}.sum span{color:${C.muted}}.sum div>span{display:block;font-size:12.5px;line-height:18px}.sum b{display:block;font-size:21px;line-height:28px}.sum b span{display:inline;font-size:inherit;color:inherit}.sum .nt{background:${DEEP};color:#fff}.sum .nt>span{color:${PALE}}
.foot{position:absolute;left:44px;right:44px;bottom:20px;display:flex;align-items:center;color:${C.muted};font-size:10px}.foot>*{flex:1}.foot .by{flex:none;font-size:11px}.by b{color:${DEEP}}.foot div{text-align:right}.foot div span{display:inline-block;background:${C.primaryContainer};color:${DEEP};font-weight:700;border-radius:99px;padding:1px 10px}`;

/** Home's balance pocket (#102) behind the header: the banknote rosette fading in from the middle, and the stitching. */
const POCKET = `<svg class="pocket" width="794" height="${HEADER}" viewBox="0 0 794 ${HEADER}"><defs><linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="-114" y1="0" x2="12" y2="0"><stop offset="0" stop-color="${PALE}" stop-opacity="0"/><stop offset="1" stop-color="${PALE}" stop-opacity=".22"/></linearGradient></defs>
<g transform="translate(644,${HEADER / 2}) scale(2)"><path d="${ROSETTE}" fill="none" stroke="url(#ink)" stroke-width=".55"/></g>
<rect x="14" y="14" width="766" height="${HEADER - 28}" rx="14" fill="none" stroke="${PALE}" stroke-opacity=".42" stroke-width="1.3" stroke-dasharray="6 4.5" stroke-linecap="round"/></svg>`;

/** The Khata mark, same artwork as src/ui/KhataMark.tsx. */
const LOGO = `<svg class="logo" viewBox="17.5 17.5 66 66"><rect x="31" y="27" width="44" height="51" rx="5" fill="#FFF1DC"/><rect x="26" y="23" width="44" height="52" rx="6" fill="#E4483B"/><rect x="26" y="23" width="10" height="52" rx="6" fill="#C2362C"/><rect x="31" y="23" width="5" height="52" fill="#C2362C"/><path d="M46 32H60M46 38.5H60M46 32H51C55 32 57 35 57 38.5C57 42 54 45 49 45H46L58 57" fill="none" stroke="#FFF1DC" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><rect x="26" y="62" width="44" height="4" fill="#F6B73C"/><circle cx="58" cy="64" r="3.6" fill="#F6B73C"/><path d="M57 66.5L54.5 73M59 66.5L61.5 72" fill="none" stroke="#F6B73C" stroke-width="2.2" stroke-linecap="round"/></svg>`;

export type PdfOptions = {
  /** "1 Dec 2026 – 27 Dec 2026" */
  range: string;
  /** "December 2026" */
  period: string;
  labels?: ExportLabels;
  /** Our own @font-face CSS. */
  fontCss?: string;
  /** "Filtered: …" on a partial file. */
  note?: string;
  /** Icon name → character in the MDI font. Without it (the font did not load) the page has no icons. */
  icon?: (name: string) => string;
};

/**
 * HTML for expo-print on A4: a khata with income on the left and expense on the right (#54), entries under their category.
 * Every interpolated value is escaped, so notes never render as markup.
 */
export function toPdfHtml(rows: ExportRow[], summary: ExportSummary, { range, period, labels: L = EN_LABELS, fontCss = '', note = '', icon }: PdfOptions): string {
  const ico = (name: string) => (icon ? `<i class="mdi">${icon(name)}</i>` : '');
  const { incomeRupees: tin, expenseRupees: tex } = summary;
  const net = tin - tex;

  const blocks = (list: ExportRow[], width: number): Block[] => groupByCategory(list).flatMap((g) => {
    const total = sumRows(g);
    const head = (amount: string, more = ''): string =>
      `<div class="gh">${ico(g[0].icon)}<span>${esc(g[0].category)}${more}</span>${amount}</div>`;
    const headH = (text: string, amountW: number) => 26 + 18 * lineCount(text, 14.5, width - 32 - amountW);
    const again = { html: head('', ` <em>${esc(L.continued)}</em>`), h: headH(`${g[0].category} ${L.continued}`, 0) };
    return [
      // Up to four entries never leave their heading; a longer category goes on under its name alone.
      { html: head(`<b>${rich(total)}</b>`), h: headH(g[0].category, textWidth(formatINR(total), 14.5)), keep: g.length <= 4 ? g.length : 2 },
      ...g.map((r) => {
        // One entry: its amount is already in the heading.
        const amount = g.length > 1 ? formatINR(Number(r.amount)) : '';
        const paid = [r.paymentMode, r.pot !== r.paymentMode && r.pot].filter(Boolean).join(' · ');
        const text = [r.note, paid].filter(Boolean).join(' · ');
        return {
          html: `<div class="er"><span class="d">${esc(r.date)}</span><span class="n">${r.note ? `${esc(r.note)} · ` : ''}<em>${esc(paid)}</em></span>${amount && `<b>${amount}</b>`}</div>`,
          h: 8 + 16 * lineCount(text, ENTRY, width - 67 - 16 - textWidth(amount, ENTRY)),
          rep: again,
        };
      }),
    ];
  });

  const used = tin > 0 ? Math.round((tex / tin) * 100) : null;
  const spent = used === null ? '' :
    `<div class="spent"><p>${esc(L.spent('\u0000')).replace('\u0000', `<b>${used}%</b>`)}</p><div class="bar"><i class="${net < 0 ? 'over' : ''}" style="width:${Math.min(100, used)}%"></i></div></div>`;
  const card = (cls: string, arrow: string, label: string, v: number, room: number) =>
    `<div class="pc ${cls}">${ico(arrow)}<span>${esc(label)}</span><b${fit(v, 20, room)}>${rich(v)}</b></div>`;
  const header = `<div class="band">${POCKET}<div class="bt">${LOGO}<div><h1>Hisaab</h1><p>${esc(L.entries(rows.length))}</p></div><div class="when"><b>${esc(period)}</b><p>${esc(range)}</p></div></div>
<div class="bn"><div><span class="net">${ico('wallet')}${esc(L.net)}</span><strong${fit(net, 54, 14)}>${rich(net)}</strong></div>${spent}</div></div>
${note ? `<div class="filtered">${esc(note)}</div>` : ''}<div class="pair">${card('in l', 'arrow-down', L.income, tin, 14)}${card('ex r', 'arrow-up', L.expense, tex, 20)}</div>`;
  const cell = (cls: string, label: string, v: number) => `<div class="${cls}"><span>${esc(label)}</span><b${fit(v, 21, 15)}>${rich(v)}</b></div>`;
  const sumUp = `<div class="sum">${cell('in', L.income, tin)}<i>−</i>${cell('ex', L.expense, tex)}<i>=</i>${cell('nt', L.net, net)}</div>`;

  const { income, expense } = sides(rows);
  const next = PAGE - FOOT - TOP_NEXT;
  const first = PAGE - FOOT - TOP - (note ? 43 + 17 * lineCount(note, 12, 706) : 0);
  const left = paginate(blocks(income, COL.income), first, next);
  const right = paginate(blocks(expense, COL.expense), first, next);
  const count = Math.max(left.pages.length, right.pages.length);
  const pages = Array.from({ length: count }, (_, i) =>
    `${i ? '<div class="strip"></div>' : header}<div class="cols"><div class="l">${left.pages[i] ?? ''}</div><div class="r">${right.pages[i] ?? ''}</div></div>`);
  // The closing line goes under the longer column, or on a page of its own when it does not fit.
  const end = Math.max(...[left, right].filter((s) => s.pages.length === count).map((s) => s.used));
  if (end + SUM_UP <= (count === 1 ? first : next)) pages[count - 1] += sumUp;
  else pages.push(`<div class="strip"></div>${sumUp}`);

  const by = esc(L.madeBy('\u0000')).replace('\u0000', '<b>Dhyan Patel</b>');
  // No lang="gu": with it Mukta Vaani loses its joined letters (ખર્ચ falls apart).
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}${css}</style></head><body>${pages
    .map((p, i) => `<section class="page">${p}<div class="foot"><span>${esc(range)}</span><span class="by">${by}</span><div><span>${i + 1} / ${pages.length}</span></div></div></section>`)
    .join('')}</body></html>`;
}
