import { useEffect } from 'react';
import { StyleSheet, TextInput, type TextStyle } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatINR, formatINRWorklet } from '../lib/money';
import { useT } from '../theme/theme';
import { EASE, MOTION, useMotion } from './motion';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = { paise: number; type?: 'expense' | 'income'; style?: TextStyle; prefix?: string };

/** Tweens from the previous value on the UI thread; always lands on exactly formatINR(paise). */
export function AnimatedAmount({ paise, type, style, prefix = '' }: Props) {
  const { colors, font } = useT();
  const { duration } = useMotion();
  const value = useSharedValue(paise);

  useEffect(() => {
    value.value = withTiming(paise, { duration: duration(MOTION.base), easing: EASE });
  }, [paise, duration, value]);

  const animatedProps = useAnimatedProps(() => {
    const text = prefix + formatINRWorklet(Math.round(value.value));
    return { text, defaultValue: text } as object;
  });

  const color = type === 'expense' ? colors.expense : type === 'income' ? colors.income : colors.ink;
  return (
    <AnimatedTextInput
      editable={false}
      underlineColorAndroid="transparent"
      defaultValue={prefix + formatINR(paise)}
      animatedProps={animatedProps}
      style={[styles.text, { color, fontFamily: font.num.semibold }, style]}
      accessibilityLabel={prefix + formatINR(paise)}
    />
  );
}

const styles = StyleSheet.create({ text: { padding: 0, fontVariant: ['tabular-nums'] } });
