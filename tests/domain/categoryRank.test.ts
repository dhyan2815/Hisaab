import { topCategories, usageCounts } from '../../src/domain/categoryRank';
import { addDays, weekdayKey } from '../../src/lib/dates';

const cats = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, sortOrder: i }));
const ids = (r: { id: string }[]) => r.map((c) => c.id);

test('no history falls back to sort_order', () => {
  expect(ids(topCategories(cats, new Map()))).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
});

test('most used first, ties by sort_order', () => {
  const usage = usageCounts([{ categoryId: 'c9' }, { categoryId: 'c9' }, { categoryId: 'c5' }, { categoryId: 'c8' }]);
  expect(ids(topCategories(cats, usage))).toEqual(['c9', 'c5', 'c8', 'c0', 'c1', 'c2', 'c3']);
});

test('selected category outside the top takes the last slot', () => {
  expect(ids(topCategories(cats, new Map(), 'c9'))).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c9']);
  expect(ids(topCategories(cats, new Map(), 'c2'))).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
});

test('hidden category only appears when the caller keeps it (editing an entry that uses it)', () => {
  const all = [...cats.slice(0, 3), { id: 'hidden', sortOrder: 99, hidden: 1 }];
  const visible = all.filter((c) => !('hidden' in c) || c.id === 'hidden');
  expect(ids(topCategories(visible, new Map([['hidden', 50]]), 'hidden'))).toEqual(['hidden', 'c0', 'c1', 'c2']);
  expect(ids(topCategories(all.slice(0, 3), new Map([['hidden', 50]])))).toEqual(['c0', 'c1', 'c2']);
});

test('short lists are not padded', () => {
  expect(ids(topCategories(cats.slice(0, 2), new Map(), 'c1'))).toEqual(['c0', 'c1']);
});

test('date helpers', () => {
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(weekdayKey('2026-11-29')).toBe('sun');
});
