import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';

/** "TODAY · SUN 29 NOV" with the day's net (income − expense) on the right: unsigned, red below zero, green above. */
export const DayHeader = memo(function DayHeader({ label, net }: { label: string; net?: number }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const amount = net === undefined ? '' : formatINR(Math.abs(net));
  const color = net === undefined || net === 0 ? colors.muted : net < 0 ? colors.expense : colors.income;
  return (
    <View style={styles.day}>
      <Text style={[styles.text, { color: colors.muted, fontFamily: font.bold }]}>{label}</Text>
      {net !== undefined && (
        <Text accessibilityLabel={net < 0 ? t('common.minus', { amount }) : undefined} style={[styles.text, { color, fontFamily: font.num.bold }]}>
          {amount}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  day: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, paddingBottom: 6, paddingHorizontal: 20, marginTop: 8 },
  text: { fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase', fontVariant: ['tabular-nums'] },
});
