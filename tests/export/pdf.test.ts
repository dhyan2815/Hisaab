import { toPdfHtml } from '../../src/export/pdf';
import { row, salary } from './fixtures';

const sum = { expenseRupees: 320, incomeRupees: 1000 };
const sides = (html: string) => html.split('<section class="side').slice(1);

test('note and names are HTML-escaped', () => {
  const html = toPdfHtml([{ ...row, note: '<script>x</script>', category: 'A&B "q"' }], sum, '<b>Nov</b>');
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('<b>Nov</b>');
  expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
  expect(html).toContain('A&amp;B &quot;q&quot;');
});

test('shows summary totals and rows', () => {
  const html = toPdfHtml([row], sum, 'Nov 2026');
  expect(html).toContain('₹320');
  expect(html).toContain('₹1,000');
  expect(html).toContain('₹680'); // net
  expect(html).toContain('28 Nov 2026');
});

test('income column comes first, each with only its own entries and category totals', () => {
  const [left, right] = sides(toPdfHtml([row, salary], sum, 'x'));
  expect(left).toContain('Income by category');
  expect(left).toContain('Salary');
  expect(left).not.toContain('Food');
  expect(right).toContain('Expense by category');
  expect(right).toContain('Food');
  expect(right).not.toContain('Salary');
});

test('an empty side gets no category block', () => {
  const [left] = sides(toPdfHtml([row], sum, 'x'));
  expect(left).not.toContain('by category');
});

test('category blocks and rows are not split across pages', () => {
  const html = toPdfHtml([row], sum, 'x');
  expect(html).toMatch(/\.cats\{[^}]*break-inside:avoid/);
  expect(html).toMatch(/tr\{break-inside:avoid/);
});

test('embeds the font CSS it is given', () => {
  expect(toPdfHtml([row], sum, 'x', undefined, '@font-face{font-family:X}')).toContain('@font-face{font-family:X}');
});

test('no time column; the filter note is shown and escaped, only when given', () => {
  expect(toPdfHtml([row], sum, 'x')).not.toContain('class="filtered"');
  expect(toPdfHtml([row], sum, 'x', undefined, '', 'Filtered: A&B')).toContain('<div class="filtered">Filtered: A&amp;B</div>');
});
