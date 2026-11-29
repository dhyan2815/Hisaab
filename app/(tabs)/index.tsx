import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { FlashList } from '@shopify/flash-list';
import { router, Tabs } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text, TouchableRipple } from 'react-native-paper';
import { formatINR } from '../../src/lib/money';
import Animated, { FadeIn } from 'react-native-reanimated';
import { editInitial, useAddSheet } from '../../src/components/AddSheet';
import { BudgetBar } from '../../src/components/BudgetBar';
import { Sparkline } from '../../src/components/charts/Sparkline';
import { DayHeader } from '../../src/components/DayHeader';
import { EntryRow } from '../../src/components/EntryRow';
import type { Entry, EntryType } from '../../src/db/schema';
import { computeBalance, computePotBalances, potOpenings } from '../../src/domain/balance';
import { applyPot } from '../../src/domain/pots';
import { PotFilter, type PotChoice } from '../../src/components/PotFilter';
import { useMoveMoney } from '../../src/components/MoveMoneySheet';
import { TransferRow } from '../../src/components/TransferRow';
import { budgetProgress } from '../../src/domain/budgets';
import { dailySpend, dayRows, type DayRow } from '../../src/domain/home';
import { dayLong, dayShort } from '../../src/i18n';
import { addDays, istMonthRange } from '../../src/lib/dates';
import { byId, useLiveBudgets, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings, useLiveTransfers } from '../../src/state/DbProvider';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton, useSync } from '../../src/sync/useSync';
import { useT, type AppTheme } from '../../src/theme/theme';
import { RADIUS } from '../../src/theme/tokens';
import { AddFab } from '../../src/ui/AddFab';
import { AnimatedAmount } from '../../src/ui/AnimatedAmount';
import { HeaderTitle } from '../../src/ui/header';
import { LedgerEmpty } from '../../src/ui/LedgerEmpty';
import { MOTION, useMotion } from '../../src/ui/motion';
import { Skeleton } from '../../src/ui/Skeleton';

const RECENT = 30;
const TREND_DAYS = 14;
const SYNC_ICON = { idle: 'cloud-check-outline', syncing: 'cloud-sync-outline', offline: 'cloud-off-outline', error: 'cloud-alert-outline' } as const;

type Row = DayRow<Entry>;

export default function HomeScreen() {
  const { t } = useTranslation();
  const theme = useT();
  const { colors, font } = theme;
  const { duration } = useMotion();
  const { openAddSheet } = useAddSheet();
  const today = useISTToday();
  const settings = useLiveSettings();
  // Cash vs Online (#19): the filter narrows the list, today's in/out and the sparkline. Balance stays whole.
  const [potChoice, setPotChoice] = useState<PotChoice>('all');
  const pot = settings.potsEnabled ? potChoice : 'all';
  const allModes = useLivePaymentModesWithDeleted();
  const trendEntries = useLiveEntries(applyPot({ from: addDays(today, -(TREND_DAYS - 1)), to: today }, pot, allModes));
  // Tapping Today · In / Out narrows the list to today's income / expense; tap again to clear.
  const [todayType, setTodayType] = useState<EntryType | null>(null);
  const toggleToday = useCallback((ty: EntryType) => setTodayType((v) => (v === ty ? null : ty)), []);
  const recent = useLiveEntries(applyPot(todayType ? { from: today, to: today, type: todayType } : {}, pot, allModes), todayType ? undefined : RECENT);
  const { status } = useSync();
  const balanceOn = !!settings.balanceEnabled && !!settings.balanceStartDate;
  // Cash vs Online set up (#19): per-pot balances, each from its own start date; else the single total.
  const pots = useMemo(() => potOpenings(settings), [settings]);
  const balanceFrom = pots ? [pots.cashStartDate, pots.onlineStartDate].sort()[0] : balanceOn ? settings.balanceStartDate! : null;
  // Off → a filter that matches nothing, so no rows are loaded for the balance.
  const balanceEntries = useLiveEntries(balanceFrom ? { from: balanceFrom } : { from: '9999-12-31' });
  const balanceTransfers = useLiveTransfers(pots ? { from: balanceFrom! } : { from: '9999-12-31' });
  const potBalances = useMemo(
    () => (pots ? computePotBalances(pots, allModes, balanceEntries, balanceTransfers) : null),
    [pots, allModes, balanceEntries, balanceTransfers],
  );
  const balance = useMemo(
    () => (potBalances ? potBalances.total : balanceOn ? computeBalance(settings.openingBalancePaise, settings.balanceStartDate!, balanceEntries) : 0),
    [potBalances, balanceOn, settings.openingBalancePaise, settings.balanceStartDate, balanceEntries],
  );
  const budgets = useLiveBudgets();
  const overall = budgets.find((b) => b.categoryId === null);
  const month = istMonthRange(today.slice(0, 7));
  // No overall budget → a filter that matches nothing.
  const monthEntries = useLiveEntries(overall ? { from: month.startDate, to: month.endDate } : { from: '9999-12-31' });
  const overallSpent = useMemo(() => (overall ? budgetProgress(overall, monthEntries).spentPaise : 0), [overall, monthEntries]);
  // Lookups include deleted rows: an old entry keeps its category's name and icon (#19).
  const cats = byId(useLiveCategoriesWithDeleted());
  const modes = byId(allModes);

  const totals = useMemo(() => {
    let inP = 0;
    let outP = 0;
    for (const e of trendEntries) if (e.occurredDate === today) e.type === 'income' ? (inP += e.amountPaise) : (outP += e.amountPaise);
    return { inP, outP };
  }, [trendEntries, today]);
  const trend = useMemo(() => dailySpend(trendEntries, today, TREND_DAYS), [trendEntries, today]);

  // Transfers (#19) show between entries, within the same window as the recent entries; never when tracking is off.
  const oldest = recent.length === RECENT ? recent[recent.length - 1].occurredDate : undefined;
  const transfers = useLiveTransfers(settings.potsEnabled && !todayType ? { from: oldest } : { from: '9999-12-31' });
  const rows = useMemo<Row[]>(() => dayRows(recent, transfers), [recent, transfers]);
  const { openMoveMoney } = useMoveMoney();

  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);
  const dayLabel = useCallback((date: string) => {
    const prefix = date === today ? t('home.today') : date === addDays(today, -1) ? t('home.yesterday') : null;
    return prefix ? `${prefix} · ${dayShort(date, t)}` : dayShort(date, t);
  }, [today, t]);

  const skeleton = useShowSkeleton();
  const entering = FadeIn.duration(duration(MOTION.base));
  const syncLabel = status === 'idle' ? t('sync.title') : t(`sync.${status}`);

  const header = (
    <View style={styles.header}>
      {balanceOn && (
        <View>
          <Text style={[styles.caps, { color: colors.muted, fontFamily: font.semibold }]}>{t('home.balance')}</Text>
          {/* Overdraft shows in the expense colour with a minus sign. */}
          <AnimatedAmount
            paise={Math.abs(balance)}
            prefix={balance < 0 ? '−' : ''}
            type={balance < 0 ? 'expense' : undefined}
            style={styles.balance}
          />
          {potBalances && (
            <View style={styles.potRow}>
              <Text style={[styles.flex, { color: colors.muted, fontFamily: font.num.medium, fontSize: 14 }]}>
                {t('home.potSplit', { cash: formatSignedPot(potBalances.cash), online: formatSignedPot(potBalances.online) })}
              </Text>
              <Button compact mode="text" icon="swap-horizontal" textColor={colors.primary} onPress={() => openMoveMoney()}>{t('move.title')}</Button>
            </View>
          )}
          <Sparkline values={trend} color={colors.primary} label={t('home.spendTrend')} />
        </View>
      )}
      {!!settings.potsEnabled && <PotFilter value={potChoice} onChange={setPotChoice} />}
      <View style={styles.cards}>
        <TodayCard label={`${t('home.today')} · ${t('home.in')}`} paise={totals.inP} type="income" theme={theme} selected={todayType === 'income'} onPress={toggleToday} />
        <TodayCard label={`${t('home.today')} · ${t('home.out')}`} paise={totals.outP} type="expense" theme={theme} selected={todayType === 'expense'} onPress={toggleToday} />
      </View>
      {overall && (
        <BudgetBar compact label={t('budgets.month')} spentPaise={overallSpent} limitPaise={overall.limitPaise} />
      )}
      {budgets.length === 0 && (
        <TouchableRipple
          accessibilityRole="link"
          borderless
          onPress={() => router.push('/settings/budgets')}
          style={[styles.nudge, { backgroundColor: colors.primaryContainer }]}
        >
          <View style={styles.nudgeRow}>
            <MaterialCommunityIcons name="target" size={24} color={colors.onPrimaryContainer} />
            <View style={styles.flex}>
              <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.bold, fontSize: 15 }}>{t('home.budgetNudge')}</Text>
              <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.regular, fontSize: 13 }}>{t('home.budgetNudgeHint')}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.onPrimaryContainer} />
          </View>
        </TouchableRipple>
      )}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Tabs.Screen
        options={{
          headerTitle: () => <HeaderTitle title={t('tabs.home')} subtitle={dayLong(today, t)} theme={theme} />,
          headerRight: () => (
            <View style={styles.actions}>
              <IconButton
                icon={SYNC_ICON[status]}
                iconColor={status === 'error' ? colors.expense : colors.ink}
                accessibilityLabel={t('home.backupStatus', { status: syncLabel })}
                onPress={() => router.navigate('/settings')}
              />
              <IconButton icon="magnify" iconColor={colors.ink} accessibilityLabel={t('search.title')} onPress={() => router.push('/search')} />
            </View>
          ),
        }}
      />
      {skeleton ? (
        <View>
          <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <MaterialCommunityIcons name="cloud-download-outline" size={20} color={colors.ink} />
            <Text style={[styles.flex, { color: colors.ink, fontFamily: font.medium, fontSize: 14 }]}>{t('home.restoring')}</Text>
          </View>
          <Skeleton rows={5} />
        </View>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(r) => (r.kind === 'day' ? `d${r.date}` : r.kind === 'entry' ? r.entry.id : `t${r.transfer.id}`)}
          getItemType={(r) => r.kind}
          contentContainerStyle={styles.listPad}
          ListHeaderComponent={header}
          ListEmptyComponent={<LedgerEmpty title={t('home.empty')} hint={t('home.emptyHint')} />}
          renderItem={({ item }) =>
            item.kind === 'day' ? (
              <DayHeader label={dayLabel(item.date)} net={item.net} />
            ) : item.kind === 'transfer' ? (
              <Animated.View entering={entering}>
                <TransferRow transfer={item.transfer} onPress={openMoveMoney} />
              </Animated.View>
            ) : (
              <Animated.View entering={entering}>
                <EntryRow entry={item.entry} category={cats.get(item.entry.categoryId)} mode={modes.get(item.entry.paymentModeId)} onPress={onPress} />
              </Animated.View>
            )
          }
        />
      )}
      <AddFab label={t('tabs.add')} onPress={() => openAddSheet()} />
    </View>
  );
}

function TodayCard({ label, paise, type, theme, selected, onPress }: {
  label: string; paise: number; type: EntryType; theme: AppTheme; selected: boolean; onPress: (t: EntryType) => void;
}) {
  const { colors, font } = theme;
  const accent = type === 'income' ? colors.income : colors.expense;
  return (
    <TouchableRipple
      accessibilityRole="button"
      accessibilityState={{ selected }}
      borderless
      onPress={() => onPress(type)}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: selected ? accent : colors.hairline, borderWidth: selected ? 2 : 1 }]}
    >
      <View style={styles.cardIn}>
        <Text style={[styles.caps, { color: selected ? accent : colors.muted, fontFamily: font.semibold }]} numberOfLines={1}>{label}</Text>
        <AnimatedAmount paise={paise} type={type} prefix={type === 'expense' ? '−' : ''} style={styles.cardAmount} />
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', marginRight: 4 },
  header: { paddingHorizontal: 20, paddingTop: 4, gap: 14 },
  caps: { fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  potRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -2, marginBottom: 4 },
  balance: { fontSize: 52, lineHeight: 60, letterSpacing: -1.8, marginTop: 6, marginBottom: 6 },
  cards: { flexDirection: 'row', gap: 8 },
  card: { flex: 1, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14 },
  cardIn: { gap: 8 },
  cardAmount: { fontSize: 19 },
  nudge: { borderRadius: RADIUS.card, paddingVertical: 14, paddingHorizontal: 16 },
  nudgeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  banner: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  listPad: { paddingBottom: 96 },
});

/** A pot can go below zero (more cash spent than recorded): show it with a minus sign. */
const formatSignedPot = (p: number) => (p < 0 ? '−' : '') + formatINR(Math.abs(p));
