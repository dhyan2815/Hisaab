import { lineCount, paginate, textWidth } from '../../src/export/paginate';

const block = (id: string, h: number, extra = {}) => ({ html: id, h, ...extra });

test('fills page one, then the next pages with their own height', () => {
  const { pages, used } = paginate([block('a', 40), block('b', 40), block('c', 40), block('d', 40), block('e', 40)], 80, 100);
  expect(pages).toEqual(['ab', 'cd', 'e']);
  expect(used).toBe(40);
});

test('a heading moves on together with the entries it keeps', () => {
  expect(paginate([block('a', 60), block('H', 20, { keep: 2 }), block('1', 20), block('2', 20)], 110, 100).pages).toEqual(['a', 'H12']);
});

test('a split category shows its name again, and that takes room too', () => {
  const rep = { html: 'H…', h: 30 };
  const { pages, used } = paginate([block('H', 20), block('1', 40, { rep }), block('2', 40, { rep })], 60, 100);
  expect(pages).toEqual(['H1', 'H…2']);
  expect(used).toBe(70);
});

test('nothing to show is one empty page; a block taller than a page does not loop or leave an empty one', () => {
  expect(paginate([], 100, 100)).toEqual({ pages: [''], used: 0 });
  expect(paginate([block('x', 500), block('y', 10)], 100, 100).pages).toEqual(['x', 'y']);
});

test('text wraps on words, and a word wider than the line breaks', () => {
  expect(lineCount('', 10, 100)).toBe(1);
  expect(lineCount('aaaa bbbb', 10, 100)).toBe(1);
  expect(lineCount('aaaa bbbb cccc dddd', 10, 65)).toBe(2);
  expect(lineCount('a'.repeat(200), 10, 100)).toBeGreaterThanOrEqual(Math.ceil(textWidth('a'.repeat(200), 10) / 100));
});
