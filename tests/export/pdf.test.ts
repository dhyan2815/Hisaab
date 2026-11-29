import { toPdfHtml } from '../../src/export/pdf';
import { row } from './fixtures';

const sum = { expenseRupees: 320, incomeRupees: 1000 };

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
