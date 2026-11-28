import { FlashList } from '@shopify/flash-list';
import { router, Tabs } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Card, IconButton, Text, useTheme } from 'react-native-paper';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { editInitial, useAddSheet } from '../../src/components/AddSheet';
import { EntryRow } from '../../src/components/EntryRow';
import type { Entry } from '../../src/db/schema';
import { BudgetBar } from '../../src/components/BudgetBar';
import { computeBalance } from '../../src/domain/balance';
import { budgetProgress } from '../../src/domain/budgets';
import { istMonthRange } from '../../src/lib/dates';
import { byId, useLiveCategories, useLiveEntries, useLiveBudgets, useLivePaymentModes, useLiveSettings } from '../../src/state/DbProvider';
import { useISTToday } from '../../src/state/useISTToday';
import { AnimatedAmount } from '../../src/ui/AnimatedAmount';
import { MOTION, useMotion } from '../../src/ui/motion';
import { useShowSkeleton } from '../../src/sync/useSync';
import { Skeleton } from '../../src/ui/Skeleton';

const RECENT = 20;

export default function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { duration } = useMotion();
  const { openAddSheet } = useAddSheet();
  const today = useISTToday();
  const todayEntries = useLiveEntries({ from: today, to: today });
  const recent = useLiveEntries(undefined, RECENT);
  const settings = useLiveSettings();
  const balanceOn = !!settings.balanceEnabled && !!settings.balanceStartDate;
  // Off → a filter that matches nothing, so no rows are loaded for the balance.
  const balanceEntries = useLiveEntries(balanceOn ? { from: settings.balanceStartDate! } : { from: '9999-12-31' });
  const balance = useMemo(
    () => (balanceOn ? computeBalance(settings.openingBalancePaise, settings.balanceStartDate!, balanceEntries) : 0),
    [balanceOn, settings.openingBalancePaise, settings.balanceStartDate, balanceEntries],
  );
  const overall = useLiveBudgets().find((b) => b.categoryId === null);
  const month = istMonthRange(today.slice(0, 7));
  // No overall budget → a filter that matches nothing.
  const monthEntries = useLiveEntries(overall ? { from: month.startDate, to: month.endDate } : { from: '9999-12-31' });
  const overallSpent = useMemo(() => (overall ? budgetProgress(overall, monthEntries).spentPaise : 0), [overall, monthEntries]);
  const cats = byId(useLiveCategories());
  const modes = byId(useLivePaymentModes());

  const totals = useMemo(() => {
    let inP = 0;
    let outP = 0;
    for (const e of todayEntries) e.type === 'income' ? (inP += e.amountPaise) : (outP += e.amountPaise);
    return { inP, outP };
  }, [todayEntries]);

  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);

  const entering = FadeInDown.duration(duration(MOTION.base));
  const skeleton = useShowSkeleton();

  if (skeleton) return <Skeleton rows={6} />;
  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <IconButton icon="magnify" accessibilityLabel={t('search.title')} onPress={() => router.push('/search')} />
          ),
        }}
      />
      <FlashList
        data={recent}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={
          <View style={styles.header}>
            {balanceOn && (
              <Card mode="contained">
                <Card.Content>
                  <Text variant="labelLarge">{t('home.balance')}</Text>
                  {/* Overdraft shows red (expense colour), otherwise green. */}
                  <AnimatedAmount paise={Math.abs(balance)} type={balance < 0 ? 'expense' : 'income'} style={styles.balance} />
                </Card.Content>
              </Card>
            )}
            <Card mode="contained">
              <Card.Content style={styles.todayRow}>
                <Text variant="titleMedium">{t('home.today')}</Text>
                <View style={styles.total}>
                  <Text variant="labelMedium">{t('home.in')}</Text>
                  <AnimatedAmount paise={totals.inP} type="income" style={styles.amount} />
                </View>
                <View style={styles.total}>
                  <Text variant="labelMedium">{t('home.out')}</Text>
                  <AnimatedAmount paise={totals.outP} type="expense" style={styles.amount} />
                </View>
              </Card.Content>
            </Card>
            {overall && (
              <Card mode="contained">
                <Card.Content>
                  <BudgetBar label={t('budgets.month')} spentPaise={overallSpent} limitPaise={overall.limitPaise} />
                </Card.Content>
              </Card>
            )}
            <Text variant="titleSmall" style={styles.section}>{t('home.recent')}</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>{t('home.empty')}</Text>}
        renderItem={({ item }) => (
          <Animated.View entering={entering}>
            <EntryRow entry={item} category={cats.get(item.categoryId)} mode={modes.get(item.paymentModeId)} onPress={onPress} />
          </Animated.View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { padding: 16, gap: 12 },
  todayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  total: { alignItems: 'flex-end' },
  amount: { fontSize: 18, fontWeight: '600' },
  balance: { fontSize: 28, fontWeight: '700' },
  section: { marginTop: 4 },
  empty: { textAlign: 'center', padding: 32 },
});
