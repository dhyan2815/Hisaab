import { BlurTargetView } from 'expo-blur';
import { router, Tabs, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { BudgetBar } from '../../src/components/BudgetBar';
import { CategoryDonut } from '../../src/components/charts/CategoryDonut';
import { MonthPicker } from '../../src/components/MonthPicker';
import { MonthSummary } from '../../src/components/MonthSummary';
import type { PotChoice } from '../../src/components/PotFilter';
import { FloatingPotTabs, PotTabs } from '../../src/components/PotTabs';
import type { EntryType } from '../../src/db/schema';
import { budgetProgress } from '../../src/domain/budgets';
import { filterToParams } from '../../src/domain/filterParams';
import { applyPot, modeIdsForPot } from '../../src/domain/pots';
import { categoryBreakdown, filterTotal } from '../../src/domain/reports';
import { presetName } from '../../src/i18n';
import { isMonth, istMonthRange } from '../../src/lib/dates';
import {
  byId, useLiveBudgets, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings,
} from '../../src/state/DbProvider';
import { useBalanceAt } from '../../src/state/useBalanceAt';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton } from '../../src/sync/useSync';
import { useT } from '../../src/theme/theme';
import { useBarScroll, useTabBarSpace } from '../../src/ui/barScroll';
import { depth } from '../../src/ui/depth';
import { Section } from '../../src/ui/Section';
import { Shift, useMove } from '../../src/ui/Shift';
import { useFloatingTabs } from '../../src/ui/useFloatingTabs';
import { Skeleton } from '../../src/ui/Skeleton';
import { Rise } from '../../src/ui/Rise';

export default function ReportsScreen() {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const today = useISTToday();
  // The monthly summary notification opens its own month (#103); the tab bar passes none and keeps the current one.
  const { month: param } = useLocalSearchParams<{ month?: string }>();
  const asked = param && isMonth(param) ? param : null;
  const [month, setMonth] = useState(() => asked ?? today.slice(0, 7));
  useEffect(() => { if (asked) setMonth(asked); }, [asked]);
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
  // The month slides the way it was turned; a new tab lets the content rise.
  const { move, turn, rise } = useMove();
  const changeMonth = (m: string) => { turn(m > month ? 1 : -1); setMonth(m); };
  const changePot = (p: PotChoice) => { rise(); setPotChoice(p); };
  const tabs = useFloatingTabs();
  const barScroll = useBarScroll(tabs.onScroll);
  const space = useTabBarSpace();
  const raised = { boxShadow: depth(dark).rest };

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
  const openSearch = useCallback((id: string, type: EntryType) => router.push({
    pathname: '/search',
    params: filterToParams(applyPot({ type, categoryIds: [id], from: startDate, to: endDate }, pot, allModes)),
  }), [startDate, endDate, pot, allModes]);
  // Memoised: new options re-render the whole navigator and restart a page transition.
  const options = useMemo(() => ({
    headerRight: () => (
      <IconButton icon="tray-arrow-up" iconColor={colors.ink} accessibilityLabel={t('export.title')} onPress={() => router.push('/settings/export')} />
    ),
  }), [colors, t]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Tabs.Screen options={options} />
      {skeleton ? <Skeleton rows={5} /> : (
        <BlurTargetView ref={tabs.target} style={[styles.screen, { backgroundColor: colors.background }]}>
          <ScrollView {...barScroll} contentContainerStyle={{ paddingBottom: space }}>
            <MonthPicker month={month} onChange={changeMonth} aboveTabs={potsOn} />
            {potsOn && <View onLayout={tabs.onLayout} style={styles.tabs}><PotTabs value={potChoice} onChange={changePot} /></View>}
            <Rise>
              <Shift move={move}><MonthSummary money={total} balance={balance} /></Shift>
            </Rise>
  
            <Rise step={1}>
              <Shift move={move} step={1}>
                <Section style={raised} title={t('reports.byCategory')} right={spending.length > 0 && accessory(t('reports.tapToSee'))}>
                  <CategoryDonut rows={spending} onSelect={openSearch} />
                </Section>
              </Shift>
            </Rise>
  
            <Rise step={2}>
              <Shift move={move} step={2}>
                <Section style={raised} title={t('reports.byIncomeCategory')} right={income.length > 0 && accessory(t('reports.tapToSee'))}>
                  <CategoryDonut rows={income} type="income" onSelect={openSearch} />
                </Section>
              </Shift>
            </Rise>
  
            {budgetRows.length > 0 && (
              <Section style={raised} title={t('budgets.title')} right={accessory(t('reports.edit'), () => router.push('/settings/budgets'))}>
                <View style={styles.gap18}>
                  {budgetRows.map((r) => <BudgetBar key={r.id} label={r.label} spentRupees={r.spentRupees} limitRupees={r.limitRupees} />)}
                </View>
              </Section>
            )}
          </ScrollView>
        </BlurTargetView>
      )}
      {potsOn && !skeleton && <FloatingPotTabs tabs={tabs} value={potChoice} onChange={changePot} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabs: { marginHorizontal: 20, marginBottom: 6 },
  gap18: { gap: 18 },
});
