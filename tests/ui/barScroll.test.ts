import { addDate, barStore, FULL, labelBox, nextBar, resizedBar, type Bar } from '../../src/ui/barScroll';

jest.mock('../../src/ui/useBottomInset', () => ({ useBottomInset: () => 0 }));

const MAX = 2000;
const go = (ys: number[], max = MAX, from: Bar = FULL) => ys.reduce((b, y) => nextBar(b, y, max), from);

test('the tab label box holds its scaled line at every system font size, inside the full bar (#114)', () => {
  for (const s of [0.85, 1, 1.15, 1.3, 2]) {
    expect(labelBox(s) - 2).toBeGreaterThanOrEqual(16 * Math.min(s, 1.15));
    expect(28 + labelBox(s)).toBeLessThanOrEqual(66);
  }
});

test('shrinks after 10 dp down, and comes back after 10 dp up', () => {
  expect(go([0, 9]).small).toBe(false);
  expect(go([0, 5, 10]).small).toBe(true); // slow scrolling adds up
  expect(go([0, 200, 191]).small).toBe(true);
  expect(go([0, 200, 195, 190]).small).toBe(false);
});

test('always full at the top', () => {
  expect(go([0, 200, 7]).small).toBe(false);
  expect(go([0, 200, -30]).small).toBe(false);
});

test('pages that barely scroll never shrink it', () => {
  expect(go([0, 60, 130], 139).small).toBe(false);
  expect(go([0, 60, 130], 140).small).toBe(true);
});

test('a page already scrolled from an earlier visit does not shrink it by itself', () => {
  expect(go([900]).small).toBe(false);
  expect(go([900, 905]).small).toBe(false);
  expect(go([900, 911]).small).toBe(true);
});

test('bouncing at the end does not flicker', () => {
  const end = go([0, MAX]);
  expect(end.small).toBe(true);
  expect(go([MAX + 60, MAX + 20, MAX], MAX, end).small).toBe(true);
});

test('a jittering finger keeps the bar as it is', () => {
  expect(go([0, 100, 97, 101, 98, 102]).small).toBe(true);
});

test('content that gets too short to scroll brings the bar back; still long content does not', () => {
  const small = go([0, 300]);
  expect(resizedBar(small, 139).small).toBe(false);
  expect(resizedBar(small, -200).small).toBe(false);
  expect(resizedBar(small, 140)).toBe(small);
});

const SCREEN = 600;
test('the store tells listeners only when the bar flips, and a reset makes it full', () => {
  const seen = jest.fn();
  const off = barStore.subscribe(seen);
  const list = {};
  for (const y of [0, 50, 90]) barStore.scrolled(list, y, MAX, SCREEN);
  expect(seen).toHaveBeenCalledTimes(1);
  barStore.reset();
  expect(seen).toHaveBeenCalledTimes(2);
  expect(barStore.small()).toBe(false);
  off();
});

test('only the list being scrolled can bring the bar back by getting shorter, not a hidden page', () => {
  const list = {};
  for (const y of [0, 300]) barStore.scrolled(list, y, MAX, SCREEN);
  barStore.resized({}, 200);
  expect(barStore.small()).toBe(true);
  barStore.resized(list, 700);
  expect(barStore.small()).toBe(false);
  barStore.reset();
});

test('Add fills in the date on a day page only', () => {
  expect(addDate('/day/2026-12-10')).toBe('2026-12-10');
  expect(addDate('/day/abc')).toBeNull();
  expect(addDate('/')).toBeNull();
  expect(addDate('/calendar')).toBeNull();
});
