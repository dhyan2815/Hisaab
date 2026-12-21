import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from './useBottomInset';

/**
 * Snap points for the modal bottom sheets, in one place so no sheet picks its own height.
 * All of them are used together with `topInset`, so a tall sheet stops below the status bar.
 */
export const SHEET_SNAP = {
  /** Home's filter: type + categories. */
  filterHome: '85%',
  /** Search's filter: type, categories, payment modes, dates and amounts. */
  filterFull: '92%',
  /** Category and payment-mode pickers. */
  picker: '85%',
  /** Export's category sheet. */
  export: '85%',
} as const;

/** Space between a sheet's pinned action row and the bar or screen edge below it (dp). */
export const SHEET_FOOTER_GAP = 12;

/** Bottom padding of a pinned action row that sits in the sheet's layout: it clears the navigation bar. */
export function sheetFooterPadding(bottom: number): number {
  return bottom + SHEET_FOOTER_GAP;
}

/** Bottom padding for scroll content that runs under a footer drawn over it (`BottomSheetFooter`). */
export function sheetBodyPadding(footerHeight: number, bottom: number): number {
  return footerHeight + bottom;
}

/**
 * What every `BottomSheetModal` needs to stay clear of the system bars: pass `topInset` to the sheet,
 * and use `bottom` (the navigation-bar clearance, see `useBottomInset`) for its pinned buttons or list padding.
 */
export function useSheetFrame(): { topInset: number; bottom: number } {
  const { top } = useSafeAreaInsets();
  const bottom = useBottomInset();
  return { topInset: top, bottom };
}
