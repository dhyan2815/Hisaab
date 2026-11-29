import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { MOTION } from './motion';

/** Pulse bars: the only placeholder, shown during the first pull on an empty device. */
export function Skeleton({ rows }: { rows: number }) {
  const { colors } = useT();
  const reduce = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    // One full 1 → .45 → 1 cycle = MOTION.slow * 3 (900 ms, M01).
    opacity.value = withRepeat(withTiming(0.45, { duration: (MOTION.slow * 3) / 2 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduce, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[styles.wrap, style]} accessibilityRole="progressbar">
      <View style={[styles.card, { backgroundColor: colors.surface }]} />
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.bar, { backgroundColor: colors.container }]} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  card: { height: 150, borderRadius: RADIUS.card, marginBottom: 8 },
  bar: { height: 54, borderRadius: RADIUS.button },
});
