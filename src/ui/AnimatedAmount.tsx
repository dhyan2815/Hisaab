import { useTranslation } from 'react-i18next';
import { StyleSheet, type TextStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';

type Props = { rupees: number; type?: 'expense' | 'income'; style?: TextStyle; prefix?: string; fit?: boolean };

/**
 * Always shows exactly formatINR(rupees) for the current render. It used to tween the text of a read-only
 * TextInput through Reanimated, but on Android (New Architecture) that animated `text` prop did not apply,
 * and TextInput ignores defaultValue after mount, so the balance stayed stale until a remount.
 * A negative amount (overdrawn balance) shows unsigned in the expense colour; the colour carries the sign,
 * and screen readers still hear "minus".
 * ponytail: no tween; bring one back only if it renders through <Text> and is verified on an Android device.
 */
export function AnimatedAmount({ rupees, type, style, prefix = '', fit }: Props) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const negative = rupees < 0;
  const kind = negative ? 'expense' : type;
  const color = kind === 'expense' ? colors.expense : kind === 'income' ? colors.income : colors.ink;
  const text = prefix + formatINR(Math.abs(rupees));
  return (
    <Text numberOfLines={fit ? 1 : undefined} adjustsFontSizeToFit={fit} accessibilityLabel={negative ? t('common.minus', { amount: text }) : undefined} style={[styles.text, { color, fontFamily: font.num.semibold }, style]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { padding: 0, fontVariant: ['tabular-nums'] } });
