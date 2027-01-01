import { useMemo } from 'react';
import { Easing, useReducedMotion } from 'react-native-reanimated';

/**
 * The only motion tokens in the app (M01 Motion spec, Midnight Ledger: precise and quick).
 * fast = chips, switches, press; base = amounts, budget bars, list enter; slow = charts.
 * Spring: stiffness 700, damping ratio 1.0 (damping = 2·√700 ≈ 53), so nothing bounces. Mass 1 is part of that:
 * Reanimated assumes 4 when none is given, which bounces and takes three times as long to come to rest.
 */
export const MOTION = { fast: 120, base: 200, slow: 300, spring: { damping: 53, stiffness: 700, mass: 1 } } as const;

/** One turn of a ring that shows work going on. Linear, so it never seems to pause. */
export const SPIN = { ms: MOTION.slow * 3, easing: Easing.linear } as const;

/** Page change (#54 follow-up): how far a page drifts while fading; how content rises in, step by step. */
export const GLIDE_PX = 30;
export const RISE = { px: 12, stagger: 40, steps: 3 } as const;
/** List rows rising after a new tab, filter or month (Shift): closer together than RISE, and only the first few wait. */
export const ROW_RISE = { stagger: 30, steps: 6 } as const;

/** cubic-bezier(.2,0,0,1): every timed Midnight move. */
export const EASE_POINTS = [0.2, 0, 0, 1] as const;
export const EASE = Easing.bezier(...EASE_POINTS);

export const motionDuration = (ms: number, reduceMotion: boolean): number => (reduceMotion ? 0 : ms);

/** Damping for a spring of the given stiffness, damping ratio and mass. */
export const damping = (stiffness: number, ratio: number, mass = 1): number => ratio * 2 * Math.sqrt(stiffness * mass);

export function useMotion(): { duration(ms: number): number; reduce: boolean } {
  const reduce = useReducedMotion();
  return useMemo(() => ({ reduce, duration: (ms: number) => motionDuration(ms, reduce) }), [reduce]);
}
