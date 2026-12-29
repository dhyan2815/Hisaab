import { calendarDays, shadeMarks } from '../../src/domain/calendar';

const e = (occurredDate: string, type: 'expense' | 'income', amountRupees: number) => ({ occurredDate, type, amountRupees });
const day = (entries: ReturnType<typeof e>[], date: string) => calendarDays(entries, '2026-12').find((d) => d.date === date)!;

test('every day of the month, in order, zeros included', () => {
  const days = calendarDays([], '2026-12');
  expect(days).toHaveLength(31);
  expect(days[0]).toEqual({ date: '2026-12-01', inRupees: 0, outRupees: 0, tier: 0, incomes: 0, expenses: 0 });
});

test('entries are counted per type, and other months are ignored', () => {
  const es = [e('2026-12-15', 'expense', 980), e('2026-12-15', 'income', 12000), e('2026-12-15', 'income', 450), e('2026-11-15', 'income', 5)];
  expect(day(es, '2026-12-15')).toMatchObject({ inRupees: 12450, outRupees: 980, incomes: 2, expenses: 1 });
});

test('a day with only income has no shade', () => {
  expect(day([e('2026-12-06', 'income', 4500)], '2026-12-06')).toMatchObject({ tier: 0, incomes: 1, expenses: 0 });
});

test('one rent day does not flatten the other days to one shade', () => {
  const spent = [15000, 200, 400, 700, 1200, 1800, 2600, 3500];
  const es = spent.map((n, i) => e(`2026-12-${String(i + 1).padStart(2, '0')}`, 'expense', n));
  const tiers = calendarDays(es, '2026-12').slice(0, spent.length).map((d) => d.tier);
  expect(new Set(tiers.slice(1)).size).toBeGreaterThanOrEqual(3);
  expect(tiers[0]).toBe(4);
  expect(tiers[1]).toBe(1);
});

test('days that cost nearly the same share a shade', () => {
  const es = [200, 205, 210, 215, 220, 225].map((n, i) => e(`2026-12-0${i + 1}`, 'expense', n));
  expect(new Set(calendarDays(es, '2026-12').slice(0, 6).map((d) => d.tier)).size).toBeLessThanOrEqual(2);
});

test('shade marks always rise, and are fixed while there are too few days to compare', () => {
  expect(shadeMarks([15000, 0, 0])).toEqual([500, 1000, 2000]);
  for (const spent of [[1, 1, 1, 1], [90, 90, 90, 90, 90], [999_999_999, 1, 1, 1], [5, 50, 500, 5000, 50000]]) {
    const [a, b, c] = shadeMarks(spent);
    expect(a < b && b < c).toBe(true);
  }
});
