import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { PieChart } from 'react-native-gifted-charts';
import { Text, TouchableRipple } from 'react-native-paper';
import type { EntryType } from '../../db/schema';
import type { categoryBreakdown } from '../../domain/reports';
import { formatINR, formatINRWhole } from '../../lib/money';
import { useT } from '../../theme/theme';
import { FitText } from '../../ui/FitText';
import { depth } from '../../ui/depth';
import { MOTION, useMotion } from '../../ui/motion';

type Slice = ReturnType<typeof categoryBreakdown>[number];

/** Category donut + legend for expense (default) or income (#40). Slices and legend rows both call onSelect. */
export const CategoryDonut = memo(function CategoryDonut({ rows, onSelect, type = 'expense' }: { rows: Slice[]; onSelect?: (categoryId: string, type: EntryType) => void; type?: EntryType }) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const { duration, reduce } = useMotion();
  const total = rows.reduce((s, r) => s + r.rupees, 0);

  if (!rows.length) return <Text style={[styles.empty, { color: colors.muted }]}>{t(type === 'income' ? 'reports.noIncome' : 'reports.noExpenses')}</Text>;

  return (
    <View style={styles.wrap}>
      <View style={[styles.pie, { boxShadow: depth(dark).chart }]}>
      <PieChart
        donut
        radius={90}
        innerRadius={66}
        innerCircleColor={colors.surface}
        isAnimated={!reduce}
        animationDuration={duration(MOTION.slow)}
        data={rows.map((r) => ({ value: r.rupees, color: r.color, onPress: () => onSelect?.(r.categoryId, type) }))}
        centerLabelComponent={() => (
          <View style={styles.center}>
            <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 12 }}>{t(type === 'income' ? 'reports.earned' : 'reports.spent')}</Text>
            <FitText style={[styles.total, { color: colors.ink, fontFamily: font.num.semibold }]}>{formatINRWhole(total)}</FitText>
          </View>
        )}
      />
      </View>
      <View style={styles.legend}>
        {rows.map((r) => (
          <TouchableRipple key={r.categoryId} onPress={() => onSelect?.(r.categoryId, type)} style={[styles.row, { borderBottomColor: colors.hairline }]}>
            <View style={styles.rowInner}>
              <View style={[styles.dot, { backgroundColor: r.color }]} />
              <Text style={[styles.name, { color: colors.ink, fontFamily: font.medium }]} numberOfLines={1}>{r.name}</Text>
              <Text numberOfLines={1} style={[styles.pct, { color: colors.muted, fontFamily: font.num.semibold }]}>{`${Math.round(r.share * 100)}%`}</Text>
              <Text style={[styles.amt, { color: colors.ink, fontFamily: font.num.semibold }]}>{formatINR(r.rupees)}</Text>
            </View>
          </TouchableRipple>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 12 },
  pie: { borderRadius: 90 },
  center: { alignItems: 'center' },
  // Inside the ring's 132 dp hole.
  total: { width: 116, textAlign: 'center', fontSize: 20, fontVariant: ['tabular-nums'] },
  legend: { alignSelf: 'stretch' },
  row: { paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  rowInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 4 },
  name: { flex: 1, fontSize: 15 },
  pct: { minWidth: 40, textAlign: 'right', fontSize: 13 },
  amt: { minWidth: 96, textAlign: 'right', fontSize: 15, fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', padding: 24 },
});
