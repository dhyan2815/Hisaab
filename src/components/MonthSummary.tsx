import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Money } from '../domain/reports';
import { formatINRWhole } from '../lib/money';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { depth } from '../ui/depth';
import { FitText } from '../ui/FitText';

const ALIGN = ['flex-start', 'center', 'flex-end'] as const;

/**
 * Earned / Spent / Balance strip for a month (Calendar, Reports). Balance is the closing balance
 * (useBalanceAt); null hides the column (balance tracking off).
 * The first column hugs the left edge, the last the right edge.
 */
export const MonthSummary = memo(function MonthSummary({ money, balance }: { money: Money; balance: number | null }) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  // [label, shown value, colour, spoken value]
  const cells: [string, string, string, string][] = [
    [t('reports.earned'), formatINRWhole(money.inRupees), colors.income, formatINRWhole(money.inRupees)],
    [t('reports.spent'), formatINRWhole(money.outRupees), colors.expense, formatINRWhole(money.outRupees)],
  ];
  if (balance !== null) {
    // Below zero: unsigned in the expense colour; screen readers still hear "minus".
    const v = formatINRWhole(Math.abs(balance));
    cells.push([t('reports.balance'), v, balance < 0 ? colors.expense : colors.ink, balance < 0 ? t('common.minus', { amount: v }) : v]);
  }
  return (
    <View style={[styles.strip, { backgroundColor: colors.surface, borderColor: colors.hairline, boxShadow: depth(dark).rest }]}>
      {cells.map(([label, value, color, spoken], i) => {
        const align = i === 0 ? ALIGN[0] : i === cells.length - 1 ? ALIGN[2] : ALIGN[1];
        return (
          <View key={label} style={[styles.cell, { alignItems: align }]} accessible accessibilityLabel={`${label} ${spoken}`}>
            <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 12 }}>{label}</Text>
            <FitText style={[styles.num, { color, fontFamily: font.num.bold }]}>{value}</FitText>
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { marginHorizontal: 16, marginTop: 6, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 10, borderRadius: RADIUS.card, borderWidth: 1 },
  // Sized by its text, so a long balance takes the room a short neighbour leaves.
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0, gap: 6 },
  num: { fontSize: 17, fontVariant: ['tabular-nums'] },
});
