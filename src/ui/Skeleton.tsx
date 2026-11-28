import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { MOTION } from './motion';

/** Shimmer bars: the only placeholder, shown during the first pull on an empty device. */
export function Skeleton({ rows }: { rows: number }) {
  const theme = useTheme();
  const reduce = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    // One full 1 → 0.4 → 1 cycle = MOTION.slow * 3.
    opacity.value = withRepeat(withTiming(0.4, { duration: (MOTION.slow * 3) / 2 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduce, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[styles.wrap, style]} accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.bar, { backgroundColor: theme.colors.surfaceVariant }]} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12 },
  bar: { height: 56, borderRadius: 12 },
});
