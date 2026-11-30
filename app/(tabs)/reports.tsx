import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Tabs } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { BudgetBar } from '../../src/components/BudgetBar';
import { CategoryDonut } from '../../src/components/charts/CategoryDonut';
import { TrendBars, type TrendPoint } from '../../src/components/charts/TrendBars';
import { MonthPicker } from '../../src/components/MonthPicker';
import { MonthSummary } from '../../src/components/MonthSummary';
import { budgetProgress } from '../../src/domain/budgets';
import { filterToParams } from '../../src/domain/filterParams';
import { modeIdsForPot } from '../../src/domain/pots';
import { PotFilter, type PotChoice } from '../../src/components/PotFilter';
import { useBalanceAt } from '../../src/state/useBalanceAt';
import { categoryBreakdown, dailyTotals, filterTotal, monthlyTrend, monthVsMonth } from '../../src/domain/reports';
import { dayMonth, monthShort, presetName } from '../../src/i18n';
import { istMonthRange, lastNMonths, prevMonth } from '../../src/lib/dates';
import { formatINR, formatINRWhole } from '../../src/lib/money';
import {
  byId, useLiveBudgets, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings,
} from '../../src/state/DbProvider';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton } from '../../src/sync/useSync';
import { useT } from '../../src/theme/theme';
import { avatarColors } from '../../src/ui/avatar';
import { Section } from '../../src/ui/Section';
import { Segmented } from '../../src/ui/Segmented';
import { Skeleton } from '../../src/ui/Skeleton';

type Range = 'daily' | '6' | '12';
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

export default function ReportsScreen() {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const today = useISTToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [range, setRange] = useState<Range>('daily');
  const potsOn = !!useLiveSettings().potsEnabled;
  const [potChoice, setPotChoice] = useState<PotChoice>('all');
  const pot = potsOn ? potChoice : 'all';
  const allModes = useLivePaymentModesWithDeleted();
  const balance = useBalanceAt(istMonthRange(month).endDate, pot);

  // One query covers the 12-month trend, this month and last month.
  const months12 = lastNMonths(month, 12);
  const entries = useLiveEntries({ from: istMonthRange(months12[0]).startDate, to: istMonthRange(month).endDate });
  const cats = useLiveCategoriesWithDeleted();
  const budgets = useLiveBudgets();
  const skeleton = useShowSkeleton();

  const { breakdown, mvm, trend, budgetRows, total, peak, avgRupees, catById } = useMemo(() => {
    // Cash vs Online (#19) narrows totals, donut, trend and month-vs-month; budgets stay on every entry.
    const ids = pot === 'all' ? null : new Set(modeIdsForPot(allModes, pot));
    const shown = ids ? entries.filter((e) => ids.has(e.paymentModeId)) : entries;
    const monthAll = entries.filter((e) => e.occurredDate.startsWith(month));
    const curr = ids ? monthAll.filter((e) => ids.has(e.paymentModeId)) : monthAll;
    const prev = shown.filter((e) => e.occurredDate.startsWith(prevMonth(month)));
    const days = dailyTotals(curr, month);
    const points: TrendPoint[] = range === 'daily'
      ? Object.entries(days).map(([d, m]) => ({ ...m, label: Number(d.slice(-2)) % 5 === 1 ? String(Number(d.slice(-2))) : '' }))
      : monthlyTrend(shown, lastNMonths(month, Number(range))).map((m) => ({ ...m, label: monthShort(m.month) }));
    const catById = byId(cats);
    const budgetRows = budgets.flatMap((b) => {
      const c = b.categoryId ? catById.get(b.categoryId) : undefined;
      return c && !c.deletedAt ? [{ id: b.id, label: presetName('category', c), limitRupees: b.limitRupees, ...budgetProgress(b, monthAll) }] : [];
    });
    const total = filterTotal(curr);
    const peak = Object.entries(days).reduce<[string, number] | null>((best, [d, m]) => (m.outRupees > (best?.[1] ?? 0) ? [d, m.outRupees] : best), null);
    // Average over the days so far this month (whole month for past months).
    const elapsed = month === today.slice(0, 7) ? Number(today.slice(-2)) : Object.keys(days).length;
    return {
      breakdown: categoryBreakdown(curr, cats), mvm: monthVsMonth(curr, prev, cats), trend: points, budgetRows, total, peak,
      avgRupees: month > today.slice(0, 7) ? 0 : Math.round(total.outRupees / elapsed), catById,
    };
  }, [entries, cats, budgets, month, range, today, t, pot, allModes]); // t: labels are translated (language switch)

  const accessory = (text: string, onPress?: () => void) => (
    <Text onPress={onPress} accessibilityRole={onPress ? 'link' : undefined} style={{ color: onPress ? colors.primary : colors.muted, fontFamily: onPress ? font.bold : font.medium, fontSize: 13 }}>
      {text}
    </Text>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <IconButton icon="tray-arrow-up" iconColor={colors.ink} accessibilityLabel={t('export.title')} onPress={() => router.push('/settings/export')} />
          ),
        }}
      />
      {skeleton ? <Skeleton rows={5} /> : (
        <ScrollView contentContainerStyle={styles.body}>
          <MonthPicker month={month} onChange={setMonth} />
          {potsOn && <PotFilter value={potChoice} onChange={setPotChoice} />}
          <MonthSummary money={total} balance={balance} />

          <Section title={t('reports.byCategory')} right={breakdown.length > 0 && accessory(t('reports.tapToSee'))}>
            <CategoryDonut
              rows={breakdown}
              onSelect={(id) => router.push({
                pathname: '/search',
                params: filterToParams({ type: 'expense', categoryIds: [id], from: istMonthRange(month).startDate, to: istMonthRange(month).endDate }),
              })}
            />
          </Section>

          <Section title={t('reports.trend')}>
            <Segmented
              value={range}
              onValueChange={(v) => setRange(v as Range)}
              buttons={[
                { value: 'daily', label: t('reports.daily'), icon: 'check' },
                { value: '6', label: t('reports.months6'), icon: 'check' },
                { value: '12', label: t('reports.months12'), icon: 'check' },
              ]}
            />
            {range === 'daily' && peak && (
              <View style={styles.stats}>
                <Text style={[styles.stat, { color: colors.muted, fontFamily: font.medium }]}>
                  {t('reports.peak', { amount: formatINRWhole(peak[1]), day: dayMonth(peak[0], t) })}
                </Text>
                <Text style={[styles.stat, { color: colors.muted, fontFamily: font.medium }]}>{t('reports.avg', { amount: formatINRWhole(avgRupees) })}</Text>
              </View>
            )}
            <View style={styles.chart}><TrendBars points={trend} paired={range !== 'daily'} /></View>
          </Section>

          {budgetRows.length > 0 && (
            <Section title={t('budgets.title')} right={accessory(t('reports.edit'), () => router.push('/settings/budgets'))}>
              <View style={styles.gap18}>
                {budgetRows.map((r) => <BudgetBar key={r.id} label={r.label} spentRupees={r.spentRupees} limitRupees={r.limitRupees} />)}
              </View>
            </Section>
          )}

          <Section title={t('reports.vsLastMonth')}>
            {mvm.length === 0 && <Text style={[styles.empty, { color: colors.muted }]}>{t('reports.noExpenses')}</Text>}
            {mvm.map((r) => {
              const up = r.pctChange != null && r.pctChange > 0;
              const down = r.pctChange != null && r.pctChange < 0;
              const c = catById.get(r.categoryId);
              const av = avatarColors(c?.color ?? colors.muted, dark);
              return (
                <View key={r.categoryId} style={[styles.mvmRow, { borderBottomColor: colors.hairline }]}>
                  <View style={[styles.avatar, { backgroundColor: av.bg }]}>
                    <MaterialCommunityIcons name={(c?.icon ?? 'help') as Icon} size={16} color={av.fg} />
                  </View>
                  <Text style={[styles.flex, { color: colors.ink, fontFamily: font.medium, fontSize: 15 }]} numberOfLines={1}>{r.name}</Text>
                  <Text style={{ color: colors.muted, fontFamily: font.num.medium, fontSize: 13 }}>{formatINR(r.currRupees)}</Text>
                  <Text style={[styles.pct, { color: up ? colors.expense : down ? colors.income : colors.muted, fontFamily: font.num.bold }]}>
                    {r.pctChange == null ? t('reports.new') : `${up ? '▲ ' : down ? '▼ ' : ''}${Math.abs(r.pctChange)}%`}
                  </Text>
                </View>
              );
            })}
          </Section>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingBottom: 24 },
  gap18: { gap: 18 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginBottom: 6, gap: 8 },
  stat: { fontSize: 12 },
  chart: { marginTop: 8, marginLeft: -8 },
  mvmRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  pct: { width: 64, textAlign: 'right', fontSize: 14 },
  empty: { textAlign: 'center', padding: 16 },
});
