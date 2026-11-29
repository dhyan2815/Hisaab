import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Money } from '../domain/reports';
import { formatINRWhole } from '../lib/money';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

/** Spent / Earned / Saved strip for a month (Calendar, Reports). Saved < 0 shows as a red minus. */
export const MonthSummary = memo(function MonthSummary({ money }: { money: Money }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const saved = money.inRupees - money.outRupees;
  const cell = (label: string, value: string, color: string) => (
    <View style={styles.cell} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 12 }}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.num, { color, fontFamily: font.num.bold }]}>{value}</Text>
    </View>
  );
  return (
    <View style={[styles.strip, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
      {cell(t('reports.spent'), formatINRWhole(money.outRupees), colors.expense)}
      {cell(t('reports.earned'), formatINRWhole(money.inRupees), colors.income)}
      {cell(t('reports.saved'), `${saved < 0 ? '−' : ''}${formatINRWhole(Math.abs(saved))}`, saved < 0 ? colors.expense : colors.ink)}
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { marginHorizontal: 16, marginTop: 6, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 10, borderRadius: RADIUS.card, borderWidth: 1 },
  cell: { flex: 1, gap: 6 },
  num: { fontSize: 17, fontVariant: ['tabular-nums'] },
});
