import type { Category, Entry } from '../../src/db/schema';
import { categoryBreakdown } from '../../src/domain/reports';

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

describe('categoryBreakdown income (#40)', () => {
  const salary = cat('a00', 'Salary', { type: 'income' });
  const gift = cat('a11', 'Gift', { type: 'income' });
  const list = [e('a00', 30000, undefined, 'income'), e('a11', 10000, undefined, 'income'), e('f00', 9999)];
  test('income only, sorted desc, shares sum to 1', () => {
    const rows = categoryBreakdown(list, [...cats, salary, gift], 'income');
    expect(rows.map((r) => [r.name, r.rupees])).toEqual([['Salary', 30000], ['Gift', 10000]]);
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1);
  });
  test('a month with no income → empty list', () => expect(categoryBreakdown([e('f00', 500)], cats, 'income')).toEqual([]));
});
