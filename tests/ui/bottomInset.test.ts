import { BUTTON_NAV_HEIGHT, resolveBottomInset } from '../../src/ui/bottomInset';

describe('resolveBottomInset', () => {
  it('raises a missing inset to the 3-button bar height (the Motorola case)', () => {
    expect(resolveBottomInset(0, 0)).toBe(BUTTON_NAV_HEIGHT);
  });
  it('treats the 2-button bar the same way', () => {
    expect(resolveBottomInset(0, 1)).toBe(BUTTON_NAV_HEIGHT);
  });
  it('keeps a larger reported inset in button mode', () => {
    expect(resolveBottomInset(56, 0)).toBe(56);
  });
  it('leaves gesture mode untouched, including 0', () => {
    expect(resolveBottomInset(0, 2)).toBe(0);
    expect(resolveBottomInset(24, 2)).toBe(24);
  });
  it('leaves an unknown mode untouched', () => {
    expect(resolveBottomInset(0, -1)).toBe(0);
    expect(resolveBottomInset(16, -1)).toBe(16);
  });
});
