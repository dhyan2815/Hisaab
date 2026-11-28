import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from 'react-native-paper';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';

const TRACK_W = 52;
const TRACK_H = 32;
const BORDER = 2;

/** M3-shaped switch drawn from the Paper theme, instead of Android's native switch. */
export function ThemedSwitch({ value, onValueChange, accessibilityLabel }: {
  value: boolean; onValueChange: (on: boolean) => void; accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const { reduce } = useMotion();
  const p = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    p.value = reduce ? (value ? 1 : 0) : withSpring(value ? 1 : 0, MOTION.spring);
  }, [value, reduce, p]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [colors.surfaceVariant, colors.primary]),
    borderColor: interpolateColor(p.value, [0, 1], [colors.outline, colors.primary]),
  }));
  const thumb = useAnimatedStyle(() => {
    const size = interpolate(p.value, [0, 1], [16, 24]);
    const inner = TRACK_H - 2 * BORDER;
    return {
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: interpolateColor(p.value, [0, 1], [colors.outline, colors.onPrimary]),
      transform: [{ translateX: interpolate(p.value, [0, 1], [(inner - 16) / 2, TRACK_W - 2 * BORDER - 24 - (inner - 24) / 2]) }],
    };
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      onPress={() => {
        haptic('selection');
        onValueChange(!value);
      }}
    >
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={thumb} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_W, height: TRACK_H, borderRadius: TRACK_H / 2, borderWidth: BORDER, justifyContent: 'center' },
});
