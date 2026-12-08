import { percentUsed } from '../../src/domain/budgets';

test('rounds down, so 100% only shows once the limit is reached', () => {
  expect(percentUsed(995, 1000)).toBe(99);
  expect(percentUsed(1000, 1000)).toBe(100);
  expect(percentUsed(29, 100)).toBe(29); // 29 / 100 * 100 would floor to 28
});
