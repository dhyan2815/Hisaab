import { useEffect } from 'react';
import { StyleSheet, TextInput, type TextStyle } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatINR, formatINRWorklet } from '../lib/money';
import { useT } from '../theme/theme';
import { EASE, MOTION, useMotion } from './motion';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = { rupees: number; type?: 'expense' | 'income'; style?: TextStyle; prefix?: string };

/** Tweens from the previous value on the UI thread; always lands on exactly formatINR(rupees). */
export function AnimatedAmount({ rupees, type, style, prefix = '' }: Props) {
  const { colors, font } = useT();
  const { duration } = useMotion();
  const value = useSharedValue(rupees);

  useEffect(() => {
    value.value = withTiming(rupees, { duration: duration(MOTION.base), easing: EASE });
  }, [rupees, duration, value]);

  const animatedProps = useAnimatedProps(() => {
    const text = prefix + formatINRWorklet(Math.round(value.value));
    return { text, defaultValue: text } as object;
  });

  const color = type === 'expense' ? colors.expense : type === 'income' ? colors.income : colors.ink;
  return (
    <AnimatedTextInput
      editable={false}
      underlineColorAndroid="transparent"
      defaultValue={prefix + formatINR(rupees)}
      animatedProps={animatedProps}
      style={[styles.text, { color, fontFamily: font.num.semibold }, style]}
      accessibilityLabel={prefix + formatINR(rupees)}
    />
  );
}

const styles = StyleSheet.create({ text: { padding: 0, fontVariant: ['tabular-nums'] } });
