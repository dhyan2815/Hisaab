import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EASE, MOTION, useMotion } from './motion';

/** The highlight behind the active tab icon: fades and widens in. */
export function TabPill({ on, color, children }: { on: boolean; color: string; children: ReactNode }) {
  const { duration } = useMotion();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: duration(MOTION.base), easing: EASE });
  }, [on, duration, p]);
  const anim = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scaleX: 0.5 + p.value / 2 }] }));
  return (
    <View style={styles.box}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: color }, anim]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 58, height: 32, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 16 },
});
