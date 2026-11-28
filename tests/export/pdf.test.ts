import { toPdfHtml } from '../../src/export/pdf';
import { row } from './fixtures';

const sum = { expensePaise: 32000, incomePaise: 100000 };

test('note and names are HTML-escaped', () => {
  const html = toPdfHtml([{ ...row, note: '<script>x</script>', category: 'A&B "q"' }], sum, '<b>Nov</b>');
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('<b>Nov</b>');
  expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
  expect(html).toContain('A&amp;B &quot;q&quot;');
});

test('shows summary totals and rows', () => {
  const html = toPdfHtml([row], sum, 'Nov 2026');
  expect(html).toContain('₹320.00');
  expect(html).toContain('₹1,000.00');
  expect(html).toContain('₹680.00'); // net
  expect(html).toContain('28 Nov 2026');
});
