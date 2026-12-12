import { toCsv } from '../../src/export/csv';
import { row, salary } from './fixtures';

const lines = (csv: string) => csv.replace('\uFEFF', '').split('\r\n');

test('income block left, expense block right, totals and net below; BOM and CRLF', () => {
  const csv = toCsv([row, salary]);
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(lines(csv)).toEqual([
    'INCOME,,,,,,,EXPENSE,,,,,',
    'Date,Time,Category,Note,Paid by,Amount (INR),,Date,Time,Category,Note,Paid by,Amount (INR)',
    '28 Nov 2026,1:40 PM,Salary,,UPI,1000,,28 Nov 2026,1:40 PM,Food,,UPI,320',
    ',,,,,,,,,,,,',
    'Total income,,,,,1000,,Total expense,,,,,320',
    'Net,,,,,680,,,,,,,',
    '',
  ]);
});

test('uneven sides leave blank cells', () => {
  expect(lines(toCsv([row, { ...row, category: 'Fuel' }, salary]))[3]).toBe(',,,,,,,28 Nov 2026,1:40 PM,Fuel,,UPI,320');
});

test('negative net stays a number', () => {
  expect(lines(toCsv([row]))[5]).toBe('Net,,,,,-320,,,,,,,');
});

test('commas, quotes and newlines are quoted per RFC 4180', () => {
  expect(toCsv([{ ...row, note: 'lunch, "team"\nsecond line' }])).toContain('"lunch, ""team""\nsecond line"');
});

test.each(['=HYPERLINK("x")', '+1', '-2+3', '@SUM(A1)', '\tx', '\rx'])('formula-looking cell %j is neutralised', (note) => {
  const quoted = note.includes('"') ? `"'${note.replace(/"/g, '""')}"` : note.includes('\r') ? `"'${note}"` : `'${note}`;
  expect(toCsv([{ ...row, note }])).toContain(`,${quoted},`);
});

test('user-named category is neutralised too', () => {
  expect(toCsv([{ ...row, category: '=cmd()' }])).toContain(",'=cmd(),");
});

test('account column (#19) sits before the amount, still neutralised', () => {
  const l = lines(toCsv([{ ...row, pot: '=cmd()' }]));
  expect(l[1]).toContain('Paid by,Account,Amount (INR)');
  expect(l[2].endsWith(",UPI,'=cmd(),320")).toBe(true);
});
