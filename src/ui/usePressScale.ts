import { useCallback } from 'react';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EASE, MOTION, useMotion } from './motion';

/** Shrinks slightly while pressed. Put `style` on an Animated.View and the two handlers on the pressable inside it. */
export function usePressScale(to = 0.985) {
  const { reduce } = useMotion();
  const scale = useSharedValue(1);
  const go = useCallback((v: number) => {
    if (!reduce) scale.value = withTiming(v, { duration: MOTION.fast, easing: EASE });
  }, [reduce, scale]);
  const onPressIn = useCallback(() => go(to), [go, to]);
  const onPressOut = useCallback(() => go(1), [go]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return { style, onPressIn, onPressOut };
}
