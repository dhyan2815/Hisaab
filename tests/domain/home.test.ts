import { dailySpend, groupByDay } from '../../src/domain/home';
import { groupInput } from '../../src/lib/money';

const e = (occurredDate: string, type: 'expense' | 'income', amountPaise: number) => ({ occurredDate, type, amountPaise });

test('groups newest-first entries by IST day with net totals', () => {
  const g = groupByDay([e('2026-11-29', 'expense', 32000), e('2026-11-29', 'expense', 2000), e('2026-11-28', 'income', 800000), e('2026-11-28', 'expense', 50000)]);
  expect(g.map((x) => [x.date, x.netPaise, x.entries.length])).toEqual([['2026-11-29', -34000, 2], ['2026-11-28', 750000, 2]]);
});

test('daily spend counts expenses only, inside the window', () => {
  expect(dailySpend([e('2026-11-29', 'expense', 100), e('2026-11-29', 'income', 999), e('2026-11-27', 'expense', 50), e('2026-11-01', 'expense', 7)], '2026-11-29', 3))
    .toEqual([50, 0, 100]);
});

test('keypad input grouping', () => {
  expect(groupInput('')).toBe('0');
  expect(groupInput('1240')).toBe('1,240');
  expect(groupInput('9999999999.9')).toBe('9,99,99,99,999.9');
  expect(groupInput('12.')).toBe('12.');
});
