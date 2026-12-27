import { useMemo, useSyncExternalStore } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useBottomInset } from './useBottomInset';

/** The floating tab bar, in dp: heights, gap to the system bar and to the content above, side margins, widths. */
export const BAR = { full: 66, small: 52, gap: 12, side: 16, smallWidth: 264, maxWidth: 480 } as const;

/** A tab label, in dp: space above, font size, line height, and how far the system font size may scale it. */
export const LABEL = { gap: 2, font: 11.5, line: 16, maxScale: 1.15 } as const;

/** The font scale a tab label uses. The label turns system scaling off and applies this itself: Android's `maxFontSizeMultiplier` caps the font but not `lineHeight` (#114). */
export const labelScale = (fontScale: number) => Math.min(fontScale, LABEL.maxScale);

/** Height of a tab label's box: its top margin, its line, and 1 dp for rounding. */
export const labelBox = (fontScale: number) => LABEL.gap + Math.ceil(LABEL.line * Math.max(labelScale(fontScale), 1)) + 1;

/** How far to scroll one way before the bar changes. */
const TURN = 10;
/** This close to the top, the bar is always full. */
const TOP = 8;
/** Pages that scroll less than this never shrink it. */
const MIN_SCROLL = 140;

/** `y` is null until the page's first scroll event; `run` is how far it has moved in one direction. */
export type Bar = { y: number | null; run: number; small: boolean };
export const FULL: Bar = { y: null, run: 0, small: false };

/** The bar after a scroll to `rawY` on a page that can scroll `max`. A bounce past either end counts as the end. */
export function nextBar(bar: Bar, rawY: number, max: number): Bar {
  const y = Math.max(0, Math.min(rawY, max));
  // The first event on a page only says where it is: it may already be scrolled from an earlier visit.
  if (bar.y === null) return { ...bar, y };
  const d = y - bar.y;
  const run = Math.sign(d) === Math.sign(bar.run) ? bar.run + d : d || bar.run;
  const small = y < TOP || max < MIN_SCROLL ? false : run >= TURN ? true : run <= -TURN ? false : bar.small;
  return { y, run, small };
}

/** The bar after the page's content changed size: full once there is too little left to scroll, since no scroll event may ever come. */
export const resizedBar = (bar: Bar, max: number): Bar => (bar.small && max < MIN_SCROLL ? { ...bar, run: 0, small: false } : bar);

/** Outside React state, like useFloatingTabs: only the bar re-renders when it flips, never the page mid-scroll. */
function makeBarStore() {
  let bar = FULL;
  /** The list that scrolled last, and its height. Hidden pages change size too, and must not move the bar. */
  let from: { list: object; height: number } | null = null;
  const subs = new Set<() => void>();
  const set = (next: Bar) => {
    const flipped = next.small !== bar.small;
    bar = next;
    if (flipped) subs.forEach((f) => f());
  };
  return {
    small: () => bar.small,
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
    scrolled: (list: object, y: number, content: number, height: number) => {
      from = { list, height };
      set(nextBar(bar, y, content - height));
    },
    resized: (list: object, content: number) => { if (from?.list === list) set(resizedBar(bar, content - from.height)); },
    /** Another page: full again, with a fresh start for its scroll position. */
    reset: () => { from = null; set(FULL); },
  };
}
export const barStore = makeBarStore();
export const useBarSmall = () => useSyncExternalStore(barStore.subscribe, barStore.small);

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

/** Spread on a page's list, so the bar follows it. `also` gets the same scroll events (FloatingPotTabs). */
export function useBarScroll(also?: (e: ScrollEvent) => void) {
  return useMemo(() => {
    const list = {};
    return {
      scrollEventThrottle: 16,
      onScroll: (e: ScrollEvent) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        barStore.scrolled(list, contentOffset.y, contentSize.height, layoutMeasurement.height);
        also?.(e);
      },
      onContentSizeChange: (_: number, height: number) => barStore.resized(list, height),
    };
  }, [also]);
}

/** Space to keep clear at the bottom of a page, so nothing ends up behind the full-size bar. */
export const useTabBarSpace = (): number => useBottomInset() + BAR.gap + BAR.full + BAR.gap;

/** The date Add fills in: the day on a day's page, else null (now). */
export const addDate = (path: string): string | null => /^\/day\/(\d{4}-\d{2}-\d{2})$/.exec(path)?.[1] ?? null;
