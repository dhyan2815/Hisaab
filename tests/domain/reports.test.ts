import type { Category, Entry } from '../../src/db/schema';
import { categoryBreakdown, monthlyTrend, monthVsMonth } from '../../src/domain/reports';

const cat = (id: string, name: string, extra: Partial<Category> = {}) =>
  ({ id, name, color: `#${id}`, presetKey: null, hidden: 0, deletedAt: null, type: 'expense', ...extra }) as Category;
const e = (categoryId: string, amountRupees: number, occurredDate = '2026-11-10', type: Entry['type'] = 'expense') =>
  ({ categoryId, amountRupees, occurredDate, type }) as Entry;

const food = cat('f00', 'Food');
const fuel = cat('f11', 'Fuel', { hidden: 1 });
const rent = cat('f22', 'Rent', { deletedAt: '2026-11-01T00:00:00Z' });
const cats = [food, fuel, rent];

describe('categoryBreakdown', () => {
  const rows = categoryBreakdown([e('f00', 3000), e('f11', 1000), e('f00', 2000), e('f22', 4000), e('f00', 9999, undefined, 'income')], cats);

  test('expenses only, sorted desc, shares sum to 1', () => {
    expect(rows.map((r) => [r.name, r.rupees])).toEqual([['Food', 5000], ['Rent', 4000], ['Fuel', 1000]]);
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1);
    expect(rows[0].share).toBeCloseTo(0.5);
  });
  test('hidden and deleted categories still appear by name and colour', () => {
    expect(rows.find((r) => r.categoryId === 'f11')).toMatchObject({ name: 'Fuel', color: '#f11' });
    expect(rows.find((r) => r.categoryId === 'f22')).toMatchObject({ name: 'Rent' });
  });
  test('empty month → empty list', () => expect(categoryBreakdown([], cats)).toEqual([]));
});

test('monthlyTrend fills months without entries with zeros', () => {
  const t = monthlyTrend(
    [e('f00', 100, '2026-09-30'), e('f00', 500, '2026-11-01', 'income'), e('f00', 200, '2026-11-30'), e('f00', 7, '2026-12-01')],
    ['2026-09', '2026-10', '2026-11'],
  );
  expect(t).toEqual([
    { month: '2026-09', inRupees: 0, outRupees: 100 },
    { month: '2026-10', inRupees: 0, outRupees: 0 },
    { month: '2026-11', inRupees: 500, outRupees: 200 },
  ]);
});

describe('monthVsMonth', () => {
  const rows = monthVsMonth([e('f00', 1320), e('f11', 500)], [e('f00', 1000), e('f22', 300)], cats);
  test('+32 for 1320 vs 1000', () => expect(rows.find((r) => r.categoryId === 'f00')?.pctChange).toBe(32));
  test('null when prev is 0', () => expect(rows.find((r) => r.categoryId === 'f11')?.pctChange).toBeNull());
  test('category only in prev month shows −100', () => {
    expect(rows.find((r) => r.categoryId === 'f22')).toMatchObject({ name: 'Rent', currRupees: 0, prevRupees: 300, pctChange: -100 });
  });
  test('income ignored', () => {
    expect(monthVsMonth([e('f00', 5, undefined, 'income')], [], cats)).toEqual([]);
  });
});
