import { toCsv } from '../../src/export/csv';
import { row } from './fixtures';

test('header, BOM and CRLF', () => {
  expect(toCsv([row])).toBe('﻿Date,Time,Type,Category,Payment mode,Amount (INR),Note\r\n28 Nov 2026,1:40 PM,Expense,Food,UPI,320.00,\r\n');
});

test('commas, quotes and newlines are quoted per RFC 4180', () => {
  expect(toCsv([{ ...row, note: 'lunch, "team"\nsecond line' }])).toContain('"lunch, ""team""\nsecond line"');
});

test.each(['=HYPERLINK("x")', '+1', '-2+3', '@SUM(A1)', '\tx', '\rx'])('formula-looking cell %j is neutralised', (note) => {
  const cell = toCsv([{ ...row, note }]).split('\r\n')[1].split(',').slice(6).join(',');
  expect(cell.replace(/^"/, '').startsWith("'")).toBe(true);
});

test('HYPERLINK example from the plan', () => {
  expect(toCsv([{ ...row, note: '=HYPERLINK("x")' }])).toContain(`"'=HYPERLINK(""x"")"`);
});

test('user-named category is neutralised too', () => {
  expect(toCsv([{ ...row, category: '=cmd()' }])).toContain(",'=cmd(),");
});

test('pot column (#19): header and value at the end, still neutralised', () => {
  const csv = toCsv([{ ...row, pot: 'Cash' }, { ...row, pot: '=cmd()' }]);
  const [head, first, second] = csv.replace('﻿', '').split('\r\n');
  expect(head).toBe('Date,Time,Type,Category,Payment mode,Amount (INR),Note,Pot');
  expect(first.endsWith(',Cash')).toBe(true);
  expect(second.endsWith(",'=cmd()")).toBe(true);
});
