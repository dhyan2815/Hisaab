import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router, Tabs } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, IconButton, Text, TouchableRipple } from 'react-native-paper';
import { formatINR } from '../../src/lib/money';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { editInitial, useAddSheet } from '../../src/components/AddSheet';
import { haptic } from '../../src/ui/haptics';
import { BudgetBar } from '../../src/components/BudgetBar';
import { Sparkline } from '../../src/components/charts/Sparkline';
import { DayHeader } from '../../src/components/DayHeader';
import { EntryRow } from '../../src/components/EntryRow';
import { FilterSheet } from '../../src/components/FilterSheet';
import type { EntryFilter } from '../../src/db/repo/entries';
import { filterTotal } from '../../src/domain/reports';
import { presetName } from '../../src/i18n';
import { RADIUS } from '../../src/theme/tokens';
import { GroupRow, MemberRow, useExpanded } from '../../src/components/GroupRow';
import type { Entry, EntryType } from '../../src/db/schema';
import { computeBalance, computePotBalances, potOpenings } from '../../src/domain/balance';
import { applyPot } from '../../src/domain/pots';
import { PotFilter, type PotChoice } from '../../src/components/PotFilter';
import { useMoveMoney } from '../../src/components/MoveMoneySheet';
import { TransferRow } from '../../src/components/TransferRow';
import { budgetProgress } from '../../src/domain/budgets';
import { dailySpend, dayRows, groupRows, rowKey, type ListRow } from '../../src/domain/home';
import { dayLong, dayShort } from '../../src/i18n';
import { addDays, istMonthRange } from '../../src/lib/dates';
import { byId, useLiveBudgets, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings, useLiveTransfers } from '../../src/state/DbProvider';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton, useSync } from '../../src/sync/useSync';
import { useT, type AppTheme } from '../../src/theme/theme';
import { AddFab } from '../../src/ui/AddFab';
import { AnimatedAmount } from '../../src/ui/AnimatedAmount';
import { HeaderTitle } from '../../src/ui/header';
import { LedgerEmpty } from '../../src/ui/LedgerEmpty';
import { MOTION, useMotion } from '../../src/ui/motion';
import { Skeleton } from '../../src/ui/Skeleton';

const PAGE = 15;
const TREND_DAYS = 14;
const SYNC_ICON = { idle: 'cloud-check-outline', syncing: 'cloud-sync-outline', offline: 'cloud-off-outline', error: 'cloud-alert-outline' } as const;

type Row = ListRow<Entry>;

export default function HomeScreen() {
  const { t } = useTranslation();
  const theme = useT();
  const { colors, font } = theme;
  const { duration, reduce } = useMotion();
  const listRef = useRef<FlashListRef<Row>>(null);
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
  // Category filter (header icon): type + categories over all dates. While on, the cards show its
  // In / Out totals and a card tap narrows its type instead of meaning "today".
  const [filter, setFilter] = useState<EntryFilter>({});
  const filtered = !!filter.type || !!filter.categoryIds?.length;
  const filterSheet = useRef<BottomSheetModal>(null);
  const applyFilter = useCallback((f: EntryFilter) => {
    setFilter({ type: f.type, categoryIds: f.categoryIds?.length ? f.categoryIds : undefined });
    setTodayType(null);
  }, []);
  const toggleToday = useCallback((ty: EntryType) => {
    if (filtered) setFilter((f) => ({ ...f, type: f.type === ty ? undefined : ty }));
    else setTodayType((v) => (v === ty ? null : ty));
  }, [filtered]);
  const todayOnly = filtered ? null : todayType;
  // Paging: about PAGE entries at a time, but a page always finishes the last day it reaches, so day
  // totals and groups are never cut in half. One extra row tells whether anything older exists.
  // The Today filter shows all of today, unpaged. Changing a filter starts again from one page.
  const listFilter = applyPot(filtered ? filter : todayOnly ? { from: today, to: today, type: todayOnly } : {}, pot, allModes);
  const [want, setWant] = useState(PAGE);
  useEffect(() => setWant(PAGE), [pot, todayType, filter]);
  const head = useLiveEntries(listFilter, todayOnly ? undefined : want + 1);
  const cut = !todayOnly && head.length > want ? head[want - 1].occurredDate : undefined;
  // Filtered card totals count every match, not just the loaded page. Off → matches nothing.
  const filterEntries = useLiveEntries(filtered ? listFilter : { from: '9999-12-31' });
  const fullDays = useLiveEntries(cut ? { ...listFilter, from: cut } : { from: '9999-12-31' });
  const recent = cut ? fullDays : head;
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
    () => (potBalances ? potBalances.total : balanceOn ? computeBalance(settings.openingBalanceRupees, settings.balanceStartDate!, balanceEntries) : 0),
    [potBalances, balanceOn, settings.openingBalanceRupees, settings.balanceStartDate, balanceEntries],
  );
  const budgets = useLiveBudgets();
  const overall = budgets.find((b) => b.categoryId === null);
  const month = istMonthRange(today.slice(0, 7));
  // No overall budget → a filter that matches nothing.
  const monthEntries = useLiveEntries(overall ? { from: month.startDate, to: month.endDate } : { from: '9999-12-31' });
  const overallSpent = useMemo(() => (overall ? budgetProgress(overall, monthEntries).spentRupees : 0), [overall, monthEntries]);
  // Lookups include deleted rows: an old entry keeps its category's name and icon (#19).
  const cats = byId(useLiveCategoriesWithDeleted());
  const modes = byId(allModes);

  const totals = useMemo(() => {
    let inP = 0;
    let outP = 0;
    if (filtered) {
      const f = filterTotal(filterEntries);
      return { inP: f.inRupees, outP: f.outRupees };
    }
    for (const e of trendEntries) if (e.occurredDate === today) e.type === 'income' ? (inP += e.amountRupees) : (outP += e.amountRupees);
    return { inP, outP };
  }, [filtered, filterEntries, trendEntries, today]);
  const trend = useMemo(() => dailySpend(trendEntries, today, TREND_DAYS), [trendEntries, today]);

  // Transfers (#19) show between entries, within the same window as the recent entries; never when tracking
  // is off or a filter is on (a transfer has no type or category).
  const transfers = useLiveTransfers(settings.potsEnabled && !todayType && !filtered ? { from: cut } : { from: '9999-12-31' });
  const [expanded, toggle] = useExpanded();
  const rows = useMemo<Row[]>(() => groupRows(dayRows(recent, transfers), expanded), [recent, transfers, expanded]);
  const { openMoveMoney } = useMoveMoney();

  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);
  const dayLabel = useCallback((date: string) => {
    const prefix = date === today ? t('home.today') : date === addDays(today, -1) ? t('home.yesterday') : null;
    return prefix ? `${prefix} · ${dayShort(date, t)}` : dayShort(date, t);
  }, [today, t]);

  // Each active filter part as a removable chip; removing the last one turns the filter off.
  const chips: { key: string; label: string; remove: (f: EntryFilter) => EntryFilter }[] = [];
  if (filter.type) chips.push({ key: 'type', label: t(`add.${filter.type}`), remove: (f) => ({ ...f, type: undefined }) });
  for (const id of filter.categoryIds ?? []) {
    const c = cats.get(id);
    if (c) chips.push({ key: id, label: presetName('category', c), remove: (f) => ({ ...f, categoryIds: f.categoryIds?.filter((x) => x !== id) }) });
  }

  const skeleton = useShowSkeleton();
  const entering = FadeIn.duration(duration(MOTION.base));
  const memberEntering = FadeInUp.duration(duration(MOTION.base));
  const syncLabel = status === 'idle' ? t('sync.title') : t(`sync.${status}`);

  const header = (
    <View style={styles.header}>
      {balanceOn && (
        <View>
          <Text style={[styles.caps, { color: colors.muted, fontFamily: font.semibold }]}>{t('home.balance')}</Text>
          {/* Overdraft shows in the expense colour with a minus sign. */}
          <AnimatedAmount
            rupees={Math.abs(balance)}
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
        <TodayCard label={filtered ? t('home.in') : `${t('home.today')} · ${t('home.in')}`} rupees={totals.inP} type="income" theme={theme}
          selected={(filtered ? filter.type : todayType) === 'income'} dim={filtered && !totals.inP} onPress={toggleToday} />
        <TodayCard label={filtered ? t('home.out') : `${t('home.today')} · ${t('home.out')}`} rupees={totals.outP} type="expense" theme={theme}
          selected={(filtered ? filter.type : todayType) === 'expense'} dim={filtered && !totals.outP} onPress={toggleToday} />
      </View>
      {filtered && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {chips.map((c) => (
            <TouchableRipple key={c.key} borderless accessibilityRole="button" accessibilityLabel={t('search.removeFilter', { name: c.label })}
              onPress={() => { haptic('selection'); setFilter(c.remove); }}
              style={[styles.chip, { borderColor: colors.primary, backgroundColor: colors.primaryContainer }]}>
              <View style={styles.chipIn}>
                <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.semibold, fontSize: 13 }}>{c.label}</Text>
                <MaterialCommunityIcons name="close" size={16} color={colors.onPrimaryContainer} />
              </View>
            </TouchableRipple>
          ))}
        </ScrollView>
      )}
      {overall && (
        <BudgetBar compact label={t('budgets.month')} spentRupees={overallSpent} limitRupees={overall.limitRupees} />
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
              <IconButton
                icon={filtered ? 'filter' : 'filter-outline'}
                iconColor={filtered ? colors.primary : colors.ink}
                accessibilityLabel={filtered ? t('search.filtersActive', { count: chips.length }) : t('search.filters')}
                onPress={() => filterSheet.current?.present()}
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
          ref={listRef}
          data={rows}
          keyExtractor={rowKey}
          getItemType={(r) => r.kind}
          contentContainerStyle={styles.listPad}
          ListHeaderComponent={header}
          ListFooterComponent={recent.length >= PAGE ? (
            <View style={styles.footer}>
              {!!cut && (
                // Next page counts from what's shown, so a long last day can't swallow the tap.
                <Button mode="outlined" textColor={colors.primary} style={{ borderColor: colors.outline }}
                  onPress={() => { haptic('selection'); setWant(recent.length + PAGE); }}>
                  {t('home.loadMore')}
                </Button>
              )}
              <TouchableRipple borderless accessibilityRole="button" style={styles.toTop}
                onPress={() => { haptic('selection'); listRef.current?.scrollToOffset({ offset: 0, animated: !reduce }); }}>
                <View style={styles.toTopRow}>
                  <MaterialCommunityIcons name="arrow-up" size={16} color={colors.muted} />
                  <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>{t('home.backToTop')}</Text>
                </View>
              </TouchableRipple>
            </View>
          ) : null}
          ListEmptyComponent={filtered ? <LedgerEmpty title={t('search.empty')} /> : <LedgerEmpty title={t('home.empty')} hint={t('home.emptyHint')} />}
          renderItem={({ item }) =>
            item.kind === 'day' ? (
              <DayHeader label={dayLabel(item.date)} net={item.net} />
            ) : item.kind === 'transfer' ? (
              <Animated.View entering={entering}>
                <TransferRow transfer={item.transfer} onPress={openMoveMoney} />
              </Animated.View>
            ) : item.kind === 'group' ? (
              <GroupRow groupKey={item.key} type={item.type} entries={item.entries} totalRupees={item.totalRupees}
                category={cats.get(item.categoryId)} expanded={expanded.has(item.key)} onToggle={toggle} />
            ) : item.kind === 'member' ? (
              <Animated.View entering={memberEntering}>
                <MemberRow entry={item.entry} category={cats.get(item.entry.categoryId)} mode={modes.get(item.entry.paymentModeId)} onPress={onPress} />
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
      <FilterSheet ref={filterSheet} filter={filter} onApply={applyFilter} categoriesOnly />
    </View>
  );
}

function TodayCard({ label, rupees, type, theme, selected, dim, onPress }: {
  label: string; rupees: number; type: EntryType; theme: AppTheme; selected: boolean; dim: boolean; onPress: (t: EntryType) => void;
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
        {/* Filter on but nothing of this type matches: a grey ₹0. */}
        <AnimatedAmount rupees={rupees} type={type} prefix={type === 'expense' && !dim ? '−' : ''} style={dim ? { ...styles.cardAmount, color: colors.muted } : styles.cardAmount} />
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
  chips: { gap: 8 },
  chip: { height: 32, paddingLeft: 12, paddingRight: 8, borderRadius: RADIUS.chip, borderWidth: 1, justifyContent: 'center' },
  chipIn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  banner: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  listPad: { paddingBottom: 96 },
  footer: { alignItems: 'center', gap: 8, paddingTop: 16 },
  toTop: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  toTopRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});

/** A pot can go below zero (more cash spent than recorded): show it with a minus sign. */
const formatSignedPot = (p: number) => (p < 0 ? '−' : '') + formatINR(Math.abs(p));
