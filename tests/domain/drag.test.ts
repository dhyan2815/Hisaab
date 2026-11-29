import { dragTarget, shiftFor } from '../../src/domain/drag';

test('dragTarget rounds at half a row and clamps to the list', () => {
  expect(dragTarget(2, 0, 56, 5)).toBe(2);
  expect(dragTarget(2, 29, 56, 5)).toBe(3);
  expect(dragTarget(2, 27, 56, 5)).toBe(2);
  expect(dragTarget(2, -29, 56, 5)).toBe(1);
  expect(dragTarget(0, -500, 56, 5)).toBe(0);
  expect(dragTarget(4, 999, 56, 5)).toBe(4);
});

test('shiftFor: rows between from and to slide one row toward the gap; others stay', () => {
  expect([0, 2, 3, 4].map((i) => shiftFor(i, 1, 3, 56))).toEqual([0, -56, -56, 0]);
  expect([0, 1, 2, 4].map((i) => shiftFor(i, 3, 1, 56))).toEqual([0, 56, 56, 0]);
  expect(shiftFor(2, 2, 2, 56)).toBe(0);
});
