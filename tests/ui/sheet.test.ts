import { resolveBottomInset } from '../../src/ui/bottomInset';
import { SHEET_FOOTER_GAP, SHEET_SNAP, sheetBodyPadding, sheetFooterPadding } from '../../src/ui/sheet';

describe('sheetFooterPadding', () => {
  test('adds the gap to the navigation-bar clearance', () => {
    expect(sheetFooterPadding(0)).toBe(SHEET_FOOTER_GAP);
    expect(sheetFooterPadding(24)).toBe(24 + SHEET_FOOTER_GAP);
    expect(sheetFooterPadding(48)).toBe(48 + SHEET_FOOTER_GAP);
  });
  test('a phone that reports no inset still clears the 3-button bar (the Motorola case)', () => {
    expect(sheetFooterPadding(resolveBottomInset(0, 0))).toBe(48 + SHEET_FOOTER_GAP);
    expect(sheetFooterPadding(resolveBottomInset(0, 1))).toBe(48 + SHEET_FOOTER_GAP);
  });
  test('gesture navigation keeps only the small gap', () => {
    expect(sheetFooterPadding(resolveBottomInset(0, 2))).toBe(SHEET_FOOTER_GAP);
  });
});

describe('sheetBodyPadding', () => {
  test('lets scroll content run clear of a footer drawn over it', () => {
    expect(sheetBodyPadding(112, 0)).toBe(112);
    expect(sheetBodyPadding(112, 48)).toBe(160);
  });
});

describe('SHEET_SNAP', () => {
  const pct = (s: string) => Number(s.replace('%', ''));
  test('the Home filter is taller than before (it was 60%)', () => {
    expect(pct(SHEET_SNAP.filterHome)).toBeGreaterThan(60);
  });
  test('the full filter is at least as tall as the Home one', () => {
    expect(pct(SHEET_SNAP.filterFull)).toBeGreaterThanOrEqual(pct(SHEET_SNAP.filterHome));
  });
  test('no sheet covers the whole screen', () => {
    for (const v of Object.values(SHEET_SNAP)) expect(pct(v)).toBeLessThan(100);
  });
});
