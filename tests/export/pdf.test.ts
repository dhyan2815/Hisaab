import { exportLabels } from '../../src/export/labels';
import { PAGE, toPdfHtml, type PdfOptions } from '../../src/export/pdf';
import { groupByCategory, type ExportRow } from '../../src/export/rows';
import { row, salary } from './fixtures';

const sum = { expenseRupees: 320, incomeRupees: 1000 };
const html = (rows: ExportRow[], o: Partial<PdfOptions> = {}, s = sum) => toPdfHtml(rows, s, { range: '1 Nov 2026 – 28 Nov 2026', period: 'November 2026', ...o });
/** What a reader sees: no CSS, no tags. */
const text = (h: string) => h.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/(−)? ?₹ (?=\d)/g, '$1₹');
const pages = (h: string) => h.split('<section class="page">').slice(1);
const column = (page: string, side: 'l' | 'r') => page.split(`<div class="${side}">`)[1].split(side === 'l' ? '<div class="r">' : '<div class="foot">')[0];
const many = (n: number, extra: Partial<ExportRow> = {}): ExportRow[] => Array.from({ length: n }, (_, i) => ({ ...row, amount: String(i + 1), note: `n${i}`, ...extra }));

test('notes, names and labels are HTML-escaped', () => {
  const h = html([{ ...row, note: '<script>x</script>', category: 'A&B "q"' }], { range: '<b>r</b>', period: '<b>p</b>', note: 'Filtered: <b>f</b>' });
  expect(h).not.toContain('<script>');
  expect(h).not.toMatch(/<b>[rpf]<\/b>/);
  expect(h).toContain('&lt;script&gt;x&lt;/script&gt;');
  expect(h).toContain('A&amp;B &quot;q&quot;');
});

test("a page fits Android's A4 (840.96 pt), so no blank page follows it", () => {
  expect(PAGE).toBeLessThan(Math.floor((840.96 * 96) / 72));
  expect(html([row])).toContain(`height:${PAGE}px`);
});

test('header: entries, period, net and the share of income spent', () => {
  const t = text(html([row, salary]));
  for (const s of ['2 entries', 'November 2026', '1 Nov 2026 – 28 Nov 2026', '₹680', '32% of income spent', '28 Nov 2026']) expect(t).toContain(s);
});

test('without income there is no share; a negative net has a minus', () => {
  const t = text(html([row], {}, { expenseRupees: 320, incomeRupees: 0 }));
  expect(t).not.toContain('of income spent');
  expect(t).toContain('Net −₹320');
});

test('income is on the left and expense on the right, each with only its own entries', () => {
  const [page] = pages(html([row, salary]));
  expect(column(page, 'l')).toContain('Salary');
  expect(column(page, 'l')).not.toContain('Food');
  expect(column(page, 'r')).toContain('Food');
  expect(column(page, 'r')).not.toContain('Salary');
});

test('a category shows its total and every entry; a single entry does not repeat the amount', () => {
  const two = text(column(pages(html([row, { ...row, amount: '80' }]))[0], 'r'));
  for (const s of ['₹400', '₹320', '₹80']) expect(two).toContain(s);
  expect(text(column(pages(html([row]))[0], 'r')).match(/₹320/g)).toHaveLength(1 + 1); // the heading, and the closing line
});

test('the largest category comes first, entries keep their order', () => {
  const g = groupByCategory([row, { ...row, category: 'Rent', amount: '900' }, { ...row, note: 'b' }]);
  expect(g.map((x) => [x[0].category, x.length])).toEqual([['Rent', 1], ['Food', 2]]);
});

test('a long statement: every entry once, side titles on page one only, name and page number on every page', () => {
  const rows = many(150);
  const all = pages(html(rows));
  expect(all.length).toBeGreaterThan(2);
  const t = text(all.join(''));
  for (let i = 0; i < 150; i++) expect(t.match(new RegExp(`\\bn${i}\\b`, 'g'))).toHaveLength(1);
  all.forEach((p, i) => {
    expect(p.includes('class="pair"')).toBe(i === 0);
    expect(text(p)).toContain('Hisaab, made by Dhyan Patel');
    expect(text(p)).toContain(`${i + 1} / ${all.length}`);
  });
  expect(text(column(all[1], 'r'))).toMatch(/^ ?Food continued/);
});

test('the account is named only where it adds something', () => {
  const t = text(html([{ ...row, paymentMode: 'Cash', pot: 'Cash' }, { ...row, pot: 'Online' }]));
  expect(t).toContain('UPI · Online');
  expect(t).not.toContain('Cash · Cash');
});

test('icons come from the caller, and the page works without them', () => {
  expect(html([row], { icon: (n) => `[${n}]` })).toContain('[silverware-fork-knife]');
  expect(html([row])).not.toContain('class="mdi"');
});

test('embeds the font CSS it is given; the filter note shows only when given', () => {
  expect(html([row], { fontCss: '@font-face{font-family:X}' })).toContain('@font-face{font-family:X}');
  expect(html([row])).not.toContain('class="filtered"');
  expect(html([row], { note: 'Filtered: A&B' })).toContain('<div class="filtered">Filtered: A&amp;B</div>');
});

test('Gujarati labels, but the credit stays English and no lang attribute (it breaks joined letters)', () => {
  const h = html([row, salary], { labels: exportLabels('gu') });
  expect(text(h)).toContain('આવકના 32% ખર્ચાયા');
  expect(text(h)).toContain('Hisaab, made by Dhyan Patel');
  expect(h).not.toContain('lang=');
});
