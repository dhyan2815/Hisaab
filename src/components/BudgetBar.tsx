import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text, useTheme } from 'react-native-paper';
import { formatINR } from '../lib/money';
import { useAppColors } from '../theme/theme';

/** Label, "₹spent of ₹limit", and a bar: primary < 80%, tertiary ≥ 80%, expense red ≥ 100%. */
export const BudgetBar = memo(function BudgetBar({ label, spentPaise, limitPaise }: { label: string; spentPaise: number; limitPaise: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useAppColors();
  const ratio = spentPaise / limitPaise;
  const color = ratio >= 1 ? colors.expense : ratio >= 0.8 ? theme.colors.tertiary : theme.colors.primary;
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${label}: ${Math.round(ratio * 100)}%`}>
      <View style={styles.row}>
        <Text variant="labelLarge" style={styles.flex} numberOfLines={1}>{label}</Text>
        <Text variant="bodySmall" style={{ color: ratio >= 1 ? colors.expense : theme.colors.onSurfaceVariant }}>
          {t('budgets.of', { spent: formatINR(spentPaise), limit: formatINR(limitPaise) })}
        </Text>
      </View>
      <ProgressBar progress={Math.min(ratio, 1)} color={color} style={styles.bar} />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  bar: { height: 8, borderRadius: 4 },
});
