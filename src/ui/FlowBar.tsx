import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useT } from '../theme/theme';
import { EASE, MOTION, useMotion } from './motion';

/**
 * Home pot meter (#78): a thin bar whose green part is the share of money in (0–100) and whose remainder is
 * red (money out). Decorative: the amounts beside it carry the meaning, so screen readers skip it.
 * Grows from 0 on first mount, then follows every new share over MOTION.slow; with reduce-motion it just jumps.
 */
export function FlowBar({ share }: { share: number }) {
  const { colors } = useT();
  const { duration, reduce } = useMotion();
  const width = useSharedValue(reduce ? share : 0);
  useEffect(() => {
    if (reduce) { width.value = share; return; }
    width.value = withTiming(share, { duration: duration(MOTION.slow), easing: EASE });
    return () => cancelAnimation(width);
  }, [share, reduce, duration, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.track, { backgroundColor: colors.expense }]}>
      <Animated.View style={[styles.fill, { backgroundColor: colors.income, borderRightColor: colors.ground }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 999, overflow: 'hidden' },
  fill: { height: 6, borderRightWidth: 2 },
});
