import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { EntryType } from '../db/schema';
import { useT } from '../theme/theme';
import { FLOW } from '../theme/tokens';
import { depth } from './depth';
import { EASE, MOTION, useMotion } from './motion';

/**
 * Money in (green) against money out (red) on one bar. `share` is the green part in percent (flowShare): 0 or 100
 * draws one colour, null (nothing moved) a grey track. `only` fades the other side. Decorative: the amounts below
 * carry the meaning, so screen readers skip it. Grows on first mount, then follows every new share.
 */
export function FlowBar({ share, only }: { share: number | null; only?: EntryType | null }) {
  const { colors, dark } = useT();
  const { reduce } = useMotion();
  const at = useSharedValue(reduce ? share ?? 0 : 0);
  useEffect(() => {
    if (share === null) return;
    if (reduce) { at.value = share; return; }
    at.value = withTiming(share, { duration: MOTION.slow, easing: EASE });
    return () => cancelAnimation(at);
  }, [share, reduce, at]);
  const inStyle = useAnimatedStyle(() => ({ flexGrow: at.value }));
  const outStyle = useAnimatedStyle(() => ({ flexGrow: 100 - at.value, marginLeft: at.value > 0 && at.value < 100 ? 4 : 0 }));
  const tone = dark ? FLOW.dark : FLOW.light;
  const shadow = depth(dark);
  const part = (type: EntryType, style: typeof inStyle, shown: boolean) => (
    <Animated.View style={[styles.part, style, { opacity: only && only !== type ? 0.25 : 1, boxShadow: shown ? shadow[type] : undefined }]}>
      <LinearGradient colors={tone[type]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.bar, share === null && { backgroundColor: colors.container2 }]}>
      {share !== null && part('income', inStyle, share > 0)}
      {share !== null && part('expense', outStyle, share < 100)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 12, borderRadius: 6, flexDirection: 'row' },
  part: { height: 12, borderRadius: 6, flexBasis: 0, overflow: 'hidden' },
});
