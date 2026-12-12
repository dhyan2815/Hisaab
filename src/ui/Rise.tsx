import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { EASE, MOTION, RISE, useMotion } from './motion';

/** Content rises into place each time its page is shown, `step` by step. Movement only, so it is never blank. */
export function Rise({ step = 0, style, children }: { step?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { reduce } = useMotion();
  const y = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      if (reduce) return;
      y.value = RISE.px;
      y.value = withDelay(Math.min(step, RISE.steps - 1) * RISE.stagger, withTiming(0, { duration: MOTION.base, easing: EASE }));
      return () => cancelAnimation(y);
    }, [reduce, step, y]),
  );
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
