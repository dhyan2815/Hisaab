import { useCallback, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Gap between the top of the page and the floating bar. */
export const FLOAT_TOP = 8;

/** The tabs float once scrolling would carry them past the top gap. `tabsY` is null until they are laid out. */
export const shouldFloat = (scrollY: number, tabsY: number | null): boolean =>
  tabsY !== null && scrollY > Math.max(0, tabsY - FLOAT_TOP);

/**
 * Tracks when a page's tabs should float. Give `onLayout` to the wrapper around the inline tabs (its parent must
 * start at the top of the scroll content) and `onScroll` to the list. `settle` returns the page to just below them.
 */
export function useFloatingTabs(scrollTo: (y: number) => void) {
  const tabsY = useRef<number | null>(null);
  const at = useRef(0);
  const [floating, setFloating] = useState(false);
  const check = useCallback(() => setFloating(shouldFloat(at.current, tabsY.current)), []);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    at.current = e.nativeEvent.contentOffset.y;
    check();
  }, [check]);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    tabsY.current = e.nativeEvent.layout.y;
    check();
  }, [check]);
  const settle = useCallback(() => {
    if (tabsY.current !== null) scrollTo(Math.max(0, tabsY.current - FLOAT_TOP) + 1);
  }, [scrollTo]);
  return { floating, onScroll, onLayout, settle };
}
