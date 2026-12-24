import { useTranslation } from 'react-i18next';
import { StyleSheet, Text as RNText, type TextStyle } from 'react-native';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';
import { FitText } from './FitText';

/** dp between a + or − and the ₹ after it. */
export const SIGN_GAP = 3;

type Props = { rupees: number; type?: 'expense' | 'income'; style?: TextStyle; prefix?: string };

/**
 * Always shows exactly formatINR(rupees) for the current render. It used to tween the text of a read-only
 * TextInput through Reanimated, but on Android (New Architecture) that animated `text` prop did not apply,
 * and TextInput ignores defaultValue after mount, so the balance stayed stale until a remount.
 * A negative amount (overdrawn balance) shows unsigned in the expense colour; the colour carries the sign,
 * and screen readers still hear "minus". Pass `prefix="−"` where the sign should show too (Home's wallet).
 * ponytail: no tween; bring one back only if it renders through <Text> and is verified on an Android device.
 */
export function AnimatedAmount({ rupees, type, style, prefix = '' }: Props) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const negative = rupees < 0;
  const kind = negative ? 'expense' : type;
  const color = kind === 'expense' ? colors.expense : kind === 'income' ? colors.income : colors.ink;
  const amount = formatINR(Math.abs(rupees));
  const text = prefix + amount;
  // Tight tracking pulls the first digit into the ₹, so the prefix and the ₹ keep their own spacing. Plain RN Text: Paper's
  // would reset the colour and font it inherits here.
  const tight = (style?.letterSpacing ?? 0) < 0;
  return (
    <FitText accessibilityLabel={negative ? t('common.minus', { amount }) : undefined} style={[styles.text, { color, fontFamily: font.num.semibold }, style]}>
      {tight ? <>{!!prefix && <RNText style={styles.prefix}>{prefix}</RNText>}<RNText style={styles.sign}>{amount[0]}</RNText>{amount.slice(1)}</> : text}
    </FitText>
  );
}

const styles = StyleSheet.create({
  text: { padding: 0, fontVariant: ['tabular-nums'] },
  prefix: { letterSpacing: SIGN_GAP },
  sign: { letterSpacing: 2 },
});
