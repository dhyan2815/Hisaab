import { memo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { percentUsed } from '../domain/budgets';
import { formatINR, formatINRWhole } from '../lib/money';
import { useT } from '../theme/theme';
import { EASE, MOTION, useMotion } from '../ui/motion';

/**
 * Label + "N% used" badge, a bar, "₹spent of ₹limit". Bar is primary below 80%, warning amber
 * from 80%, expense red from 100%. `compact` (Home): label and amount on one line, 6 dp bar.
 */
export const BudgetBar = memo(function BudgetBar({ label, spentRupees, limitRupees, compact = false }: {
  label: string; spentRupees: number; limitRupees: number; compact?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { duration } = useMotion();
  const ratio = spentRupees / limitRupees;
  const pct = percentUsed(spentRupees, limitRupees);
  const bar = ratio >= 1 ? colors.expense : ratio >= 0.8 ? colors.warnBar : colors.primary;
  const tone = ratio >= 1 ? colors.expense : ratio >= 0.8 ? colors.warn : colors.muted;
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withTiming(Math.min(ratio, 1), { duration: duration(MOTION.base), easing: EASE });
  }, [ratio, duration, fill]);
  // A full-width fill slid in from the left: moving it costs no layout, unlike animating its width.
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: `${(fill.value - 1) * 100}%` }] }));
  const amounts = t('budgets.of', { spent: formatINR(spentRupees), limit: formatINR(limitRupees) });
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${label}: ${pct}%`}>
      <View style={styles.row}>
        <Text style={[styles.flex, { color: compact ? colors.muted : colors.ink, fontFamily: compact ? font.medium : font.semibold, fontSize: compact ? 13 : 15 }]} numberOfLines={1}>
          {label}
        </Text>
        {compact ? (
          <Text style={[styles.num, { color: colors.muted, fontFamily: font.num.medium }]}>{amounts}</Text>
        ) : ratio >= 0.8 && (
          <Text style={[styles.badge, { color: tone, backgroundColor: `${bar}38`, fontFamily: font.bold }]}>
            {ratio >= 1 ? t('budgets.overBy', { amount: formatINRWhole(spentRupees - limitRupees) }) : `${pct}%`}
          </Text>
        )}
      </View>
      <View style={[styles.track, { height: compact ? 6 : 8, backgroundColor: colors.container2 }]}>
        <Animated.View style={[styles.fill, { backgroundColor: bar }, fillStyle]} />
      </View>
      {!compact && <Text style={[styles.num, { color: tone, fontFamily: font.num.medium }]}>{amounts}</Text>}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  num: { fontSize: 13, fontVariant: ['tabular-nums'] },
  badge: { fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  track: { borderRadius: 999, overflow: 'hidden' },
  fill: { width: '100%', height: '100%', borderRadius: 999 },
});
