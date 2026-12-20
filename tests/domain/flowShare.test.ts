import { flowShare } from '../../src/domain/balance';

describe('flowShare (Home pot meter, #78)', () => {
  test('is the share of money in, as a percent', () => {
    expect(flowShare(50, 50)).toBe(50);
    expect(flowShare(75, 25)).toBe(75);
    expect(flowShare(30000, 21537)).toBeCloseTo(58.2, 1);
    expect(flowShare(3883500, 3724812)).toBeCloseTo(51.04, 1);
  });

  test('nothing has moved: a neutral 50', () => {
    expect(flowShare(0, 0)).toBe(50);
  });

  test('stays within 2–98 so both colours always show', () => {
    expect(flowShare(100, 0)).toBe(98);
    expect(flowShare(0, 100)).toBe(2);
    expect(flowShare(1, 999_999_999)).toBe(2);
    expect(flowShare(999_999_999, 1)).toBe(98);
  });

  test('handles the largest amounts without overflow', () => {
    const v = flowShare(999_999_999, 999_999_999);
    expect(v).toBe(50);
  });
});
