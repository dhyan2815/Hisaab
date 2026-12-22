import { flowShare } from '../../src/domain/balance';

describe('flowShare (the Today bar on Home)', () => {
  test('is the share of money in, as a percent', () => {
    expect(flowShare(50, 50)).toBe(50);
    expect(flowShare(75, 25)).toBe(75);
    expect(flowShare(30000, 21537)).toBeCloseTo(58.2, 1);
  });

  test('nothing has moved: no share, so the bar is grey and never half green and half red', () => {
    expect(flowShare(0, 0)).toBeNull();
  });

  test('only money in, or only money out: one colour', () => {
    expect(flowShare(100, 0)).toBe(100);
    expect(flowShare(0, 100)).toBe(0);
  });

  test('when both moved, both colours stay visible', () => {
    expect(flowShare(1, 999_999_999)).toBe(4);
    expect(flowShare(999_999_999, 1)).toBe(96);
    expect(flowShare(999_999_999, 999_999_999)).toBe(50);
  });
});
