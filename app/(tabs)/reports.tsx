import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { BudgetBar } from '../../src/components/BudgetBar';
import { CategoryDonut } from '../../src/components/charts/CategoryDonut';
import { TrendBars, type TrendPoint } from '../../src/components/charts/TrendBars';
import { MonthPicker } from '../../src/components/MonthPicker';
import { filterToParams } from '../../src/domain/filterParams';
import { budgetProgress } from '../../src/domain/budgets';
import { categoryBreakdown, dailyTotals, monthlyTrend, monthVsMonth } from '../../src/domain/reports';
import { istMonthRange, lastNMonths, prevMonth } from '../../src/lib/dates';
import { formatINR } from '../../src/lib/money';
import { monthShort, presetName } from '../../src/i18n';
import { byId, useLiveBudgets, useLiveCategoriesWithDeleted, useLiveEntries } from '../../src/state/DbProvider';
import { useISTToday } from '../../src/state/useISTToday';
import { useAppColors } from '../../src/theme/theme';
import { useShowSkeleton } from '../../src/sync/useSync';
import { Skeleton } from '../../src/ui/Skeleton';

type Range = 'daily' | '6' | '12';

export default function ReportsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useAppColors();
  const today = useISTToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [range, setRange] = useState<Range>('daily');

  // One query covers the 12-month trend, this month and last month.
  const months12 = lastNMonths(month, 12);
  const entries = useLiveEntries({ from: istMonthRange(months12[0]).startDate, to: istMonthRange(month).endDate });
  const cats = useLiveCategoriesWithDeleted();
  const budgets = useLiveBudgets();
  const skeleton = useShowSkeleton();

  const { breakdown, mvm, trend, budgetRows } = useMemo(() => {
    const curr = entries.filter((e) => e.occurredDate.startsWith(month));
    const prev = entries.filter((e) => e.occurredDate.startsWith(prevMonth(month)));
    const points: TrendPoint[] = range === 'daily'
      ? Object.entries(dailyTotals(curr, month)).map(([d, m]) => ({ ...m, label: Number(d.slice(-2)) % 5 === 1 ? String(Number(d.slice(-2))) : '' }))
      : monthlyTrend(entries, lastNMonths(month, Number(range))).map((m) => ({ ...m, label: monthShort(m.month) }));
    const catById = byId(cats);
    const budgetRows = budgets.flatMap((b) => {
      const c = b.categoryId ? catById.get(b.categoryId) : undefined;
      return c && !c.deletedAt ? [{ id: b.id, label: presetName('category', c), limitPaise: b.limitPaise, ...budgetProgress(b, curr) }] : [];
    });
    return { breakdown: categoryBreakdown(curr, cats), mvm: monthVsMonth(curr, prev, cats), trend: points, budgetRows };
  }, [entries, cats, budgets, month, range, t]); // t: labels are translated (language switch)

  if (skeleton) return <Skeleton rows={5} />;
  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.body}>
      <MonthPicker month={month} onChange={setMonth} />

      <Card mode="contained">
        <Card.Title title={t('reports.byCategory')} />
        <Card.Content>
          <CategoryDonut
            rows={breakdown}
            onSelect={(id) => router.push({
              pathname: '/search',
              params: filterToParams({ type: 'expense', categoryIds: [id], from: istMonthRange(month).startDate, to: istMonthRange(month).endDate }),
            })}
          />
        </Card.Content>
      </Card>

      <Card mode="contained">
        <Card.Title title={t('reports.trend')} />
        <Card.Content style={styles.gap}>
          <SegmentedButtons
            value={range}
            onValueChange={(v) => setRange(v as Range)}
            buttons={[
              { value: 'daily', label: t('reports.daily') },
              { value: '6', label: t('reports.months6') },
              { value: '12', label: t('reports.months12') },
            ]}
          />
          <TrendBars points={trend} paired={range !== 'daily'} />
        </Card.Content>
      </Card>

      {budgetRows.length > 0 && (
        <Card mode="contained">
          <Card.Title title={t('budgets.title')} />
          <Card.Content style={styles.gap}>
            {budgetRows.map((r) => <BudgetBar key={r.id} label={r.label} spentPaise={r.spentPaise} limitPaise={r.limitPaise} />)}
          </Card.Content>
        </Card>
      )}

      <Card mode="contained">
        <Card.Title title={t('reports.vsLastMonth')} />
        <Card.Content>
          {mvm.length === 0 && <Text style={styles.empty}>{t('reports.noExpenses')}</Text>}
          {mvm.map((r) => {
            const up = r.pctChange != null && r.pctChange > 0;
            const down = r.pctChange != null && r.pctChange < 0;
            return (
              <View key={r.categoryId} style={styles.mvmRow}>
                <Text style={styles.flex} numberOfLines={1}>{r.name}</Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{formatINR(r.currPaise)}</Text>
                <Text
                  variant="labelLarge"
                  style={[styles.pct, { color: up ? colors.expense : down ? colors.income : theme.colors.onSurfaceVariant }]}
                >
                  {r.pctChange == null ? t('reports.new') : `${up ? '▲' : down ? '▼' : ''} ${Math.abs(r.pctChange)}%`}
                </Text>
              </View>
            );
          })}
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 12, gap: 12 },
  gap: { gap: 12 },
  mvmRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  flex: { flex: 1 },
  pct: { minWidth: 64, textAlign: 'right' },
  empty: { textAlign: 'center', padding: 16 },
});
