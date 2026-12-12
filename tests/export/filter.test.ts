import { activeCategories, filterByCategories, filterNote } from '../../src/export/filter';
import { EN_LABELS } from '../../src/export/labels';
import { cat, entry } from './fixtures';

const cats = [cat('fuel', 'Fuel', { sortOrder: 1 }), cat('food', 'Food'), cat('idle', 'Idle'), cat('sal', 'Salary', { type: 'income' }), cat('old', 'Old', { hidden: 1, sortOrder: 2 })];
const es = [
  entry('1', 'a', { categoryId: 'food' }),
  entry('2', 'b', { categoryId: 'fuel' }),
  entry('3', 'c', { categoryId: 'old' }),
  entry('4', 'd', { categoryId: 'sal', type: 'income' }),
];
const ids = (l: { id: string }[]) => l.map((x) => x.id);

test('lists only categories with entries, hidden ones included, in sort order per side', () => {
  const a = activeCategories(es, cats);
  expect(ids(a.income)).toEqual(['sal']);
  expect(ids(a.expense)).toEqual(['food', 'fuel', 'old']);
});

test('nothing selected keeps everything', () => {
  expect(ids(filterByCategories(es, new Set()))).toEqual(['1', '2', '3', '4']);
});

test('each side filters on its own: an untouched side stays whole', () => {
  expect(ids(filterByCategories(es, new Set(['fuel'])))).toEqual(['2', '4']);
});

test('selections on both sides apply together', () => {
  expect(ids(filterByCategories(es, new Set(['food', 'sal'])))).toEqual(['1', '4']);
});

test('note names the filtered side and its categories', () => {
  expect(filterNote(es, new Set(['fuel', 'food']), cats, EN_LABELS)).toBe('Filtered: Expense: Food, Fuel');
});

test('no note when nothing is left out', () => {
  expect(filterNote(es, new Set(), cats, EN_LABELS)).toBe('');
  expect(filterNote(es, new Set(['sal']), cats, EN_LABELS)).toBe('');
});
