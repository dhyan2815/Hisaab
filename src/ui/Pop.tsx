import { useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { EASE, MOTION, useMotion } from './motion';

const POP_SCALE = 1.06;

/** A quick scale pop on the UI thread whenever `trigger` changes (e.g. the typed amount). Off with reduce motion. */
export function Pop({ trigger, style, children }: { trigger: unknown; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { reduce } = useMotion();
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // no pop on mount
    if (reduce) return;
    const half = { duration: MOTION.fast / 2, easing: EASE };
    scale.value = withSequence(withTiming(POP_SCALE, half), withTiming(1, half));
  }, [trigger, reduce, scale]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
