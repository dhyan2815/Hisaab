import { buildExportRows, headerCells, rowCells, summarize } from '../../src/export/rows';
import { EN_LABELS, exportLabels } from '../../src/export/labels';
import { toCsv } from '../../src/export/csv';
import { toPdfHtml } from '../../src/export/pdf';
import type { Transfer } from '../../src/db/schema';
import { cat, entry, mode } from './fixtures';

const cats = [cat('c1', 'Food'), cat('old', 'Old Category', { hidden: 1 }), cat('sal', 'Salary', { type: 'income' })];
const modes = [mode('m1', 'Cash'), mode('m2', 'Gone', { hidden: 1 })];

test('hidden categories and modes still export their names', () => {
  const r = buildExportRows([entry('e', '2026-11-28T08:10:00.000Z', { categoryId: 'old', paymentModeId: 'm2' })], cats, modes);
  expect(r[0].category).toBe('Old Category');
  expect(r[0].paymentMode).toBe('Gone');
});

test('rows are oldest first with IST date/time, plain amount and type label', () => {
  const r = buildExportRows([
    entry('b', '2026-11-28T18:20:00.000Z', { amountPaise: 1250, type: 'income', categoryId: 'sal', note: 'hi' }), // 23:50 IST
    entry('a', '2026-11-01T03:30:00.000Z'),
  ], cats, modes);
  expect(r.map((x) => x.amount)).toEqual(['320.00', '12.50']);
  expect(r[1]).toEqual({ date: '28 Nov 2026', time: '11:50 PM', type: 'Income', category: 'Salary', paymentMode: 'Cash', amount: '12.50', note: 'hi' });
});

test('summarize totals expense and income in paise', () => {
  expect(summarize([entry('a', 'x'), entry('b', 'y', { type: 'income', amountPaise: 99 })])).toEqual({ expensePaise: 32000, incomePaise: 99 });
});

describe('pots (#19)', () => {
  const pm = [mode('m1', 'Cash', { presetKey: 'cash' }), mode('m2', 'UPI', { presetKey: 'upi' }), mode('m3', 'Purse', { pot: 'cash' })];
  const es = [entry('a', '2026-11-01T03:30:00.000Z', { paymentModeId: 'm1' }), entry('b', '2026-11-02T03:30:00.000Z', { paymentModeId: 'm2' }),
    entry('c', '2026-11-03T03:30:00.000Z', { paymentModeId: 'm3' })];

  test('with pots on, each row carries its localized pot', () => {
    expect(buildExportRows(es, cats, pm, EN_LABELS, { pots: true }).map((r) => r.pot)).toEqual(['Cash', 'Online', 'Cash']);
    expect(buildExportRows(es, cats, pm, exportLabels('gu'), { pots: true }).map((r) => r.pot)).toEqual(['રોકડ', 'ઓનલાઇન', 'રોકડ']);
  });

  test('with pots on, the header and cells gain a trailing Pot column', () => {
    const rows = buildExportRows(es, cats, pm, EN_LABELS, { pots: true });
    expect(headerCells(rows, EN_LABELS)).toEqual([...EN_LABELS.header, 'Pot']);
    expect(rowCells(rows[0])).toHaveLength(8);
    expect(rowCells(rows[0])[7]).toBe('Cash');
  });

  test('with pots off, rows, header and cells are unchanged', () => {
    const rows = buildExportRows(es, cats, pm, EN_LABELS);
    expect(rows[0]).not.toHaveProperty('pot');
    expect(headerCells(rows, EN_LABELS)).toEqual(EN_LABELS.header);
    expect(rowCells(rows[0])).toHaveLength(7);
  });
});

describe('transfers (#19)', () => {
  const tr = (id: string, occurredAt: string, extra: Partial<Transfer> = {}): Transfer => ({
    id, userId: 'u', createdAt: occurredAt, updatedAt: occurredAt, deletedAt: null, dirty: 0,
    fromPot: 'online', toPot: 'cash', amountPaise: 200000, occurredAt, occurredDate: occurredAt.slice(0, 10), note: null, ...extra,
  });
  const pm = [mode('m1', 'Cash', { presetKey: 'cash' })];

  test('transfer rows: type Transfer, blank category and mode, pot "Online → Cash", merged by time', () => {
    const rows = buildExportRows(
      [entry('a', '2026-11-01T03:30:00.000Z', { paymentModeId: 'm1' }), entry('b', '2026-11-03T03:30:00.000Z', { paymentModeId: 'm1' })],
      cats, pm, EN_LABELS, { pots: true, transfers: [tr('t', '2026-11-02T03:30:00.000Z', { note: 'ATM' })] },
    );
    expect(rows.map((r) => r.type)).toEqual(['Expense', 'Transfer', 'Expense']);
    expect(rows[1]).toEqual({ date: '2 Nov 2026', time: '9:00 AM', type: 'Transfer', category: '', paymentMode: '', amount: '2000.00', note: 'ATM', pot: 'Online → Cash' });
  });

  test('gu labels', () => {
    const [r] = buildExportRows([], cats, pm, exportLabels('gu'), { pots: true, transfers: [tr('t', '2026-11-02T03:30:00.000Z', { fromPot: 'cash', toPot: 'online' })] });
    expect(r.pot).toBe('રોકડ → ઓનલાઇન');
    expect(r.type).not.toBe('Transfer');
  });

  test('pots off: transfers are left out', () => {
    expect(buildExportRows([], cats, pm, EN_LABELS, { transfers: [tr('t', '2026-11-02T03:30:00.000Z')] })).toEqual([]);
  });

  test('a nasty transfer note stays valid CSV, neutralised, and is escaped in the PDF (Review Focus 4)', () => {
    const note = '=cmd()|" ,x\nline2 <script>alert(1)</script>';
    const rows = buildExportRows([], cats, pm, EN_LABELS, { pots: true, transfers: [tr('t', '2026-11-02T03:30:00.000Z', { note })] });
    const csv = toCsv(rows);
    expect(csv).toContain(`"'=cmd()|"" ,x\nline2 <script>alert(1)</script>"`);
    expect(csv.split('\r\n')[0].endsWith(',Pot')).toBe(true);
    const html = toPdfHtml(rows, summarize([]), 'Nov');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
