import { router, Tabs } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { BudgetBar } from '../../src/components/BudgetBar';
import { CategoryDonut } from '../../src/components/charts/CategoryDonut';
import { MonthPicker } from '../../src/components/MonthPicker';
import { MonthSummary } from '../../src/components/MonthSummary';
import { PotFilter, type PotChoice } from '../../src/components/PotFilter';
import type { EntryType } from '../../src/db/schema';
import { budgetProgress } from '../../src/domain/budgets';
import { filterToParams } from '../../src/domain/filterParams';
import { applyPot, modeIdsForPot } from '../../src/domain/pots';
import { categoryBreakdown, filterTotal } from '../../src/domain/reports';
import { presetName } from '../../src/i18n';
import { istMonthRange } from '../../src/lib/dates';
import {
  byId, useLiveBudgets, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings,
} from '../../src/state/DbProvider';
import { useBalanceAt } from '../../src/state/useBalanceAt';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton } from '../../src/sync/useSync';
import { useT } from '../../src/theme/theme';
import { Section } from '../../src/ui/Section';
import { Skeleton } from '../../src/ui/Skeleton';
import { Rise } from '../../src/ui/Rise';

export default function ReportsScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const today = useISTToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const potsOn = !!useLiveSettings().potsEnabled;
  const [potChoice, setPotChoice] = useState<PotChoice>('all');
  const pot = potsOn ? potChoice : 'all';
  const allModes = useLivePaymentModesWithDeleted();
  const { startDate, endDate } = istMonthRange(month);
  const balance = useBalanceAt(endDate, pot);

  const entries = useLiveEntries({ from: startDate, to: endDate });
  const cats = useLiveCategoriesWithDeleted();
  const budgets = useLiveBudgets();
  const skeleton = useShowSkeleton();

  const { spending, income, budgetRows, total } = useMemo(() => {
    // Cash vs Online (#19) narrows totals and both donuts; budgets stay on every entry.
    const ids = pot === 'all' ? null : new Set(modeIdsForPot(allModes, pot));
    const curr = ids ? entries.filter((e) => ids.has(e.paymentModeId)) : entries;
    const catById = byId(cats);
    const budgetRows = budgets.flatMap((b) => {
      const c = b.categoryId ? catById.get(b.categoryId) : undefined;
      return c && !c.deletedAt ? [{ id: b.id, label: presetName('category', c), limitRupees: b.limitRupees, ...budgetProgress(b, entries) }] : [];
    });
    return {
      spending: categoryBreakdown(curr, cats), income: categoryBreakdown(curr, cats, 'income'), budgetRows, total: filterTotal(curr),
    };
  }, [entries, cats, budgets, pot, allModes, t]); // t: labels are translated (language switch)

  const accessory = (text: string, onPress?: () => void) => (
    <Text onPress={onPress} accessibilityRole={onPress ? 'link' : undefined} style={{ color: onPress ? colors.primary : colors.muted, fontFamily: onPress ? font.bold : font.medium, fontSize: 13 }}>
      {text}
    </Text>
  );
  // Tapping a slice or legend row opens Search on that category and type for the month.
  const openSearch = (type: EntryType) => (id: string) => router.push({
    pathname: '/search',
    params: filterToParams(applyPot({ type, categoryIds: [id], from: startDate, to: endDate }, pot, allModes)),
  });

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
          <Rise>
            <MonthSummary money={total} balance={balance} />
          </Rise>

          <Rise step={1}>
            <Section title={t('reports.byCategory')} right={spending.length > 0 && accessory(t('reports.tapToSee'))}>
              <CategoryDonut rows={spending} onSelect={openSearch('expense')} />
            </Section>
          </Rise>

          <Rise step={2}>
            <Section title={t('reports.byIncomeCategory')} right={income.length > 0 && accessory(t('reports.tapToSee'))}>
              <CategoryDonut rows={income} type="income" onSelect={openSearch('income')} />
            </Section>
          </Rise>

          {budgetRows.length > 0 && (
            <Section title={t('budgets.title')} right={accessory(t('reports.edit'), () => router.push('/settings/budgets'))}>
              <View style={styles.gap18}>
                {budgetRows.map((r) => <BudgetBar key={r.id} label={r.label} spentRupees={r.spentRupees} limitRupees={r.limitRupees} />)}
              </View>
            </Section>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingBottom: 24 },
  gap18: { gap: 18 },
});
