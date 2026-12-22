import { useMemo } from 'react';
import { Easing, useReducedMotion } from 'react-native-reanimated';

/**
 * The only motion tokens in the app (M01 Motion spec, Midnight Ledger: precise and quick).
 * fast = chips, switches, press; base = amounts, budget bars, list enter; slow = charts.
 * Spring: stiffness 700, damping ratio 1.0 (damping = 2·√700 ≈ 53), so nothing bounces.
 */
export const MOTION = { fast: 120, base: 200, slow: 300, spring: { damping: 53, stiffness: 700 } } as const;

/** Page change (#54 follow-up): how far a page drifts while fading; how content rises in, step by step. */
export const GLIDE_PX = 30;
export const RISE = { px: 12, stagger: 40, steps: 3 } as const;
/** List rows rising after a new tab, filter or month (Shift): closer together than RISE, and only the first few wait. */
export const ROW_RISE = { stagger: 30, steps: 6 } as const;

/** cubic-bezier(.2,0,0,1): every timed Midnight move. */
export const EASE_POINTS = [0.2, 0, 0, 1] as const;
export const EASE = Easing.bezier(...EASE_POINTS);

export const motionDuration = (ms: number, reduceMotion: boolean): number => (reduceMotion ? 0 : ms);

/** Damping for a spring of the given stiffness and damping ratio (mass 1). */
export const damping = (stiffness: number, ratio: number): number => ratio * 2 * Math.sqrt(stiffness);

export function useMotion(): { duration(ms: number): number; reduce: boolean } {
  const reduce = useReducedMotion();
  return useMemo(() => ({ reduce, duration: (ms: number) => motionDuration(ms, reduce) }), [reduce]);
}
