import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { PieChart } from 'react-native-gifted-charts';
import { Text, TouchableRipple, useTheme } from 'react-native-paper';
import type { categoryBreakdown } from '../../domain/reports';
import { formatINR } from '../../lib/money';
import { MOTION, useMotion } from '../../ui/motion';

type Slice = ReturnType<typeof categoryBreakdown>[number];

/** Expense donut + legend. Slices and legend rows both call onSelect. */
export function CategoryDonut({ rows, onSelect }: { rows: Slice[]; onSelect?: (categoryId: string) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { duration, reduce } = useMotion();
  const total = rows.reduce((s, r) => s + r.paise, 0);

  if (!rows.length) return <Text style={styles.empty}>{t('reports.noExpenses')}</Text>;

  return (
    <View style={styles.wrap}>
      <PieChart
        donut
        radius={96}
        innerRadius={64}
        innerCircleColor={theme.colors.surface}
        isAnimated={!reduce}
        animationDuration={duration(MOTION.slow)}
        data={rows.map((r) => ({ value: r.paise, color: r.color, onPress: () => onSelect?.(r.categoryId) }))}
        centerLabelComponent={() => (
          <View style={styles.center}>
            <Text variant="labelSmall">{t('reports.spent')}</Text>
            <Text variant="titleSmall">{formatINR(total)}</Text>
          </View>
        )}
      />
      <View style={styles.legend}>
        {rows.map((r) => (
          <TouchableRipple key={r.categoryId} onPress={() => onSelect?.(r.categoryId)} style={styles.row}>
            <View style={styles.rowInner}>
              <View style={[styles.dot, { backgroundColor: r.color }]} />
              <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>{`${Math.round(r.share * 100)}%`}</Text>
              <Text style={styles.amt}>{formatINR(r.paise)}</Text>
            </View>
          </TouchableRipple>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 12 },
  center: { alignItems: 'center' },
  legend: { alignSelf: 'stretch' },
  row: { paddingVertical: 6 },
  rowInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  name: { flex: 1 },
  amt: { minWidth: 96, textAlign: 'right' },
  empty: { textAlign: 'center', padding: 24 },
});
