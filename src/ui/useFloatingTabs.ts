import { useState, useSyncExternalStore, type ComponentRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, View } from 'react-native';

/** Gap between the top of the page and the floating bar. */
export const FLOAT_TOP = 8;

/** The tabs float once scrolling would carry them past the top gap. `tabsY` is null until they are laid out. */
export const shouldFloat = (scrollY: number, tabsY: number | null): boolean =>
  tabsY !== null && scrollY > Math.max(0, tabsY - FLOAT_TOP);

/** Whether the tabs float, outside React state: only the floating bar re-renders when it flips, not the page mid-scroll. */
function makeFloating() {
  let tabsY: number | null = null;
  let at = 0;
  let floating = false;
  const subs = new Set<() => void>();
  const check = () => {
    const next = shouldFloat(at, tabsY);
    if (next === floating) return;
    floating = next;
    subs.forEach((f) => f());
  };
  return {
    /** The page's BlurTargetView: what the floating bar blurs on Android. */
    target: { current: null as ComponentRef<typeof View> | null },
    get: () => floating,
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => { at = e.nativeEvent.contentOffset.y; check(); },
    onLayout: (e: LayoutChangeEvent) => { tabsY = e.nativeEvent.layout.y; check(); },
  };
}
export type Floating = ReturnType<typeof makeFloating>;

/**
 * Tracks when a page's tabs should float. Wrap the list in a BlurTargetView with `ref={tabs.target}`, give `onLayout` to the wrapper around the inline tabs (its parent must
 * start at the top of the scroll content), `onScroll` to the list and the whole object to FloatingPotTabs.
 * Switching tabs never moves the page.
 */
export function useFloatingTabs(): Floating {
  return useState(makeFloating)[0];
}

export const useIsFloating = (f: Floating): boolean => useSyncExternalStore(f.subscribe, f.get);
