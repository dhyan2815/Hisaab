import { DIALOG_GAP, DIALOG_MIN_HEIGHT, dialogMaxHeight } from '../../src/ui/keyboard';

describe('dialogMaxHeight', () => {
  test('keyboard closed: leaves the status bar, nav bar and a gap each side', () => {
    expect(dialogMaxHeight(900, 0, 40, 24)).toBe(900 - 40 - 24 - DIALOG_GAP * 2);
  });
  test('keyboard open: reserves the keyboard instead of the nav bar', () => {
    expect(dialogMaxHeight(900, 420, 40, 24)).toBe(900 - 40 - 420 - DIALOG_GAP * 2);
  });
  test('never squeezed below the minimum', () => {
    expect(dialogMaxHeight(600, 560, 40, 24)).toBe(DIALOG_MIN_HEIGHT);
  });
});
