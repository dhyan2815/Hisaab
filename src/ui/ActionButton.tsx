import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

/** Midnight 52 dp button: primary filled, tonal, or outline. Wraps Paper's Button. */
export function ActionButton({ tone = 'primary', style, contentStyle, labelStyle, ...rest }: Omit<ComponentProps<typeof Button>, 'mode'> & {
  tone?: 'primary' | 'tonal' | 'outline' | 'danger';
}) {
  const { colors, font } = useT();
  const mode = tone === 'outline' ? 'outlined' : 'contained';
  const bg = tone === 'primary' ? colors.primary : tone === 'tonal' ? colors.primaryContainer : tone === 'danger' ? colors.expense : undefined;
  const fg = tone === 'primary' ? colors.onPrimary : tone === 'tonal' ? colors.onPrimaryContainer : tone === 'danger' ? colors.onError : colors.ink;
  return (
    <Button
      mode={mode}
      buttonColor={bg}
      textColor={fg}
      style={[styles.btn, tone === 'outline' && { borderColor: colors.outline }, style]}
      contentStyle={[styles.content, contentStyle]}
      labelStyle={[styles.label, { fontFamily: font.bold }, labelStyle]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  btn: { borderRadius: RADIUS.button },
  content: { height: 52 },
  label: { fontSize: 16, lineHeight: 20, marginVertical: 0 },
});
