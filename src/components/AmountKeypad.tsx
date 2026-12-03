import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import type { KeypadKey } from './keypad';

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['00', '0', 'back'],
];

/** Holding ⌫: repeats after this long, then every REPEAT_MS. */
const HOLD_MS = 350;
const REPEAT_MS = 70;
const PRESSED_SCALE = 0.92;

/**
 * Flat Midnight keys. A key fires on touch-down (like a dialer) and scales on the UI thread; each key is
 * memoised, so typing re-renders only the amount, never the pad. `fill`: rows stretch to the parent's height.
 */
export const Keypad = memo(function Keypad({ onKey, fill = false }: { onKey: (k: KeypadKey) => void; fill?: boolean }) {
  return (
    <View style={[styles.grid, fill && styles.flex]}>
      {ROWS.map((row) => (
        <View key={row.join('')} style={[styles.row, fill && styles.flex]}>
          {row.map((k) => <Key key={k} k={k} onKey={onKey} fill={fill} />)}
        </View>
      ))}
    </View>
  );
});

const Key = memo(function Key({ k, onKey, fill }: { k: KeypadKey; onKey: (k: KeypadKey) => void; fill: boolean }) {
  const { colors, font } = useT();
  const { reduce } = useMotion();
  const pressed = useSharedValue(0);
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = useCallback(() => {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const style = useAnimatedStyle(() => ({
    backgroundColor: pressed.value ? colors.container : 'transparent',
    transform: [{ scale: reduce ? 1 : withTiming(pressed.value ? PRESSED_SCALE : 1, { duration: MOTION.fast, easing: EASE }) }],
  }));

  return (
    <Pressable
      style={[styles.flex, fill ? styles.keyFill : styles.keyFixed]}
      accessibilityRole="button"
      accessibilityLabel={k === 'back' ? 'Backspace' : k}
      onPressIn={() => {
        pressed.value = 1;
        haptic('selection');
        onKey(k);
      }}
      onPressOut={() => {
        pressed.value = 0;
        stop();
      }}
      delayLongPress={HOLD_MS}
      onLongPress={k === 'back' ? () => { repeat.current = setInterval(() => onKey('back'), REPEAT_MS); } : undefined}
    >
      <Animated.View style={[styles.key, style]}>
        {k === 'back' ? (
          <MaterialCommunityIcons name="backspace-outline" size={24} color={colors.ink} />
        ) : (
          <Text maxFontSizeMultiplier={1.2} style={[styles.digit, { color: colors.ink, fontFamily: font.num.semibold }]}>{k}</Text>
        )}
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: { flex: 1, borderRadius: RADIUS.key, alignItems: 'center', justifyContent: 'center' },
  keyFixed: { height: 54 },
  keyFill: { minHeight: 44 },
  digit: { fontSize: 24 },
  flex: { flex: 1 },
});
