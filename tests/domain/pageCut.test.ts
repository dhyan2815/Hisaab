import { pageCut } from '../../src/domain/home';

const day = (d: string, n: number) => Array.from({ length: n }, () => ({ occurredDate: d }));

test('cuts at the last shown day when older entries exist', () => {
  const entries = [...day('2026-12-10', 10), ...day('2026-12-05', 10), ...day('2026-12-01', 3)];
  expect(pageCut(entries, 15)).toBe('2026-12-05');
});

test('no cut when the page already reaches the oldest day (Calendar "Load more" would do nothing)', () => {
  // 20 entries on one day: more than a page, but the page finishes that day, so everything already shows.
  expect(pageCut(day('2026-12-01', 20), 15)).toBeUndefined();
  expect(pageCut([...day('2026-12-10', 10), ...day('2026-12-05', 10)], 15)).toBeUndefined();
});

test('no cut when everything fits in the page', () => {
  expect(pageCut(day('2026-12-01', 15), 15)).toBeUndefined();
  expect(pageCut([], 15)).toBeUndefined();
});
