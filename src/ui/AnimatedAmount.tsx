import { StyleSheet, type TextStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';

type Props = { rupees: number; type?: 'expense' | 'income'; style?: TextStyle; prefix?: string };

/**
 * Always shows exactly formatINR(rupees) for the current render. It used to tween the text of a read-only
 * TextInput through Reanimated, but on Android (New Architecture) that animated `text` prop did not apply,
 * and TextInput ignores defaultValue after mount, so the balance stayed stale until a remount.
 * ponytail: no tween; bring one back only if it renders through <Text> and is verified on an Android device.
 */
export function AnimatedAmount({ rupees, type, style, prefix = '' }: Props) {
  const { colors, font } = useT();
  const color = type === 'expense' ? colors.expense : type === 'income' ? colors.income : colors.ink;
  return (
    <Text style={[styles.text, { color, fontFamily: font.num.semibold }, style]}>
      {prefix + formatINR(rupees)}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { padding: 0, fontVariant: ['tabular-nums'] } });
