import { FLOAT_TOP, shouldFloat } from '../../src/ui/useFloatingTabs';

test('tabs float once they would pass the top gap, and return when scrolled back', () => {
  const y = 300;
  expect(shouldFloat(0, y)).toBe(false);
  expect(shouldFloat(y - FLOAT_TOP, y)).toBe(false);
  expect(shouldFloat(y - FLOAT_TOP + 1, y)).toBe(true);
  expect(shouldFloat(y + 500, y)).toBe(true);
});

test('never float before the tabs are laid out, or while the list is pulled down', () => {
  expect(shouldFloat(900, null)).toBe(false);
  expect(shouldFloat(-40, 4)).toBe(false);
});
