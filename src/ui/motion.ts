import { useMemo } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/** The only motion tokens in the app (ms). */
export const MOTION = { fast: 150, base: 220, slow: 300, spring: { damping: 20, stiffness: 220 } } as const;

export const motionDuration = (ms: number, reduceMotion: boolean): number => (reduceMotion ? 0 : ms);

export function useMotion(): { duration(ms: number): number; reduce: boolean } {
  const reduce = useReducedMotion();
  return useMemo(() => ({ reduce, duration: (ms: number) => motionDuration(ms, reduce) }), [reduce]);
}
