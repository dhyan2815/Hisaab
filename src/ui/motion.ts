import { useMemo } from 'react';
import { Easing, useReducedMotion } from 'react-native-reanimated';

/**
 * The only motion tokens in the app (M01 Motion spec, Midnight Ledger: precise and quick).
 * fast = chips, switches, press; base = amounts, budget bars, list enter; slow = charts.
 * Spring: stiffness 700, damping ratio 1.0 (damping = 2·√700 ≈ 53), so nothing bounces.
 */
export const MOTION = { fast: 120, base: 200, slow: 300, spring: { damping: 53, stiffness: 700 } } as const;

/** cubic-bezier(.2,0,0,1): every timed Midnight move. */
export const EASE = Easing.bezier(0.2, 0, 0, 1);

export const motionDuration = (ms: number, reduceMotion: boolean): number => (reduceMotion ? 0 : ms);

/** Damping for a spring of the given stiffness and damping ratio (mass 1). */
export const damping = (stiffness: number, ratio: number): number => ratio * 2 * Math.sqrt(stiffness);

export function useMotion(): { duration(ms: number): number; reduce: boolean } {
  const reduce = useReducedMotion();
  return useMemo(() => ({ reduce, duration: (ms: number) => motionDuration(ms, reduce) }), [reduce]);
}
