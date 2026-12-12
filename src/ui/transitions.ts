import type { ComponentProps } from 'react';
import type { Tabs } from 'expo-router';
import { Easing } from 'react-native';
import { EASE_POINTS, GLIDE_PX, MOTION } from './motion';

type Options = Extract<NonNullable<ComponentProps<typeof Tabs>['screenOptions']>, object>;
type Interpolator = NonNullable<Extract<Options, { sceneStyleInterpolator?: unknown }>['sceneStyleInterpolator']>;

/** progress is -1 / 0 / 1 for a page before / at / after the focused one in route order. */
export const forGlide: Interpolator = ({ current }) => {
  const at = (from: number, to: number, after: number) => current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [from, to, after] });
  return { sceneStyle: { opacity: at(0, 1, 0), transform: [{ translateX: at(-GLIDE_PX, 0, GLIDE_PX) }] } };
};

/**
 * Tab-navigator options for moving between pages. The navigator animates with React Native's Animated on the
 * native driver, hence its Easing here rather than Reanimated's.
 */
export function pageTransition(reduce: boolean): Options {
  if (reduce) return { animation: 'none' };
  return {
    animation: 'shift',
    sceneStyleInterpolator: forGlide,
    transitionSpec: { animation: 'timing', config: { duration: MOTION.base, easing: Easing.bezier(...EASE_POINTS) } },
  };
}
