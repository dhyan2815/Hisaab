import { useEffect } from 'react';
import { StyleSheet, TextInput, type TextStyle } from 'react-native';
import { useTheme } from 'react-native-paper';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { formatINR, formatINRWorklet } from '../lib/money';
import { useAppColors } from '../theme/theme';
import { MOTION, useMotion } from './motion';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = { paise: number; type?: 'expense' | 'income'; style?: TextStyle };

/** Tweens from the previous value on the UI thread; always lands on exactly formatINR(paise). */
export function AnimatedAmount({ paise, type, style }: Props) {
  const theme = useTheme();
  const colors = useAppColors();
  const { duration } = useMotion();
  const value = useSharedValue(paise);

  useEffect(() => {
    value.value = withTiming(paise, { duration: duration(MOTION.slow), easing: Easing.out(Easing.cubic) });
  }, [paise, duration, value]);

  const animatedProps = useAnimatedProps(() => {
    const text = formatINRWorklet(Math.round(value.value));
    return { text, defaultValue: text } as object;
  });

  const color = type === 'expense' ? colors.expense : type === 'income' ? colors.income : theme.colors.onSurface;
  return (
    <AnimatedTextInput
      editable={false}
      underlineColorAndroid="transparent"
      defaultValue={formatINR(paise)}
      animatedProps={animatedProps}
      style={[styles.text, { color }, style]}
      accessibilityLabel={formatINR(paise)}
    />
  );
}

const styles = StyleSheet.create({ text: { padding: 0, fontVariant: ['tabular-nums'] } });
