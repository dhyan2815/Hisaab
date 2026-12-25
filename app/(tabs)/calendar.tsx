import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router, Tabs } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text, TouchableRipple } from 'react-native-paper';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { editInitial, useAddSheet } from '../../src/components/AddSheet';
import { DayHeader } from '../../src/components/DayHeader';
import { EntryRow } from '../../src/components/EntryRow';
import { FilterButton } from '../../src/components/FilterButton';
import { FilterChips } from '../../src/components/FilterChips';
import { FilterSheet } from '../../src/components/FilterSheet';
import { GroupRow, MemberRow, useExpanded } from '../../src/components/GroupRow';
import { MonthPicker } from '../../src/components/MonthPicker';
import { MonthSummary } from '../../src/components/MonthSummary';
import type { PotChoice } from '../../src/components/PotFilter';
import { FloatingPotTabs, PotTabs } from '../../src/components/PotTabs';
import type { EntryFilter } from '../../src/db/repo/entries';
import type { Entry } from '../../src/db/schema';
import { cardFilter, categoryFilter, dayRows, filterCount, groupRows, incomeOnly, pageCut, rowKey, type ListRow } from '../../src/domain/home';
import { applyPot } from '../../src/domain/pots';
import { dailyTotals, filterTotal } from '../../src/domain/reports';
import { dayShort } from '../../src/i18n';
import { addDays, istMonthRange, mondayOffset, weekRows } from '../../src/lib/dates';
import { formatINRWhole, shortRupees } from '../../src/lib/money';
import {
  useById, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings,
} from '../../src/state/DbProvider';
import { useBalanceAt } from '../../src/state/useBalanceAt';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton } from '../../src/sync/useSync';
import { useT } from '../../src/theme/theme';
import { RADIUS } from '../../src/theme/tokens';
import { useBarScroll, useTabBarSpace } from '../../src/ui/barScroll';
import { depth } from '../../src/ui/depth';
import { FitText } from '../../src/ui/FitText';
import { haptic } from '../../src/ui/haptics';
import { mixHex } from '../../src/ui/avatar';
import { LedgerEmpty } from '../../src/ui/LedgerEmpty';
import { MOTION, useMotion } from '../../src/ui/motion';
import { Skeleton } from '../../src/ui/Skeleton';
import { Rise } from '../../src/ui/Rise';
import { Shift, useMove } from '../../src/ui/Shift';
import { useFloatingTabs } from '../../src/ui/useFloatingTabs';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
/** Heat steps: expense blended into the surface by spend relative to the month's top day. */
const HEAT = [0, 0.12, 0.24, 0.36, 0.46];
const CELL_RADIUS = 16;
const PAGE = 15;

export default function CalendarScreen() {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const { openAddSheet } = useAddSheet();
  const today = useISTToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const { startDate, endDate } = istMonthRange(month);
  // Cash vs Online (#19): narrows Earned, Spent, Balance and the heat-map to one pot.
  const potsOn = !!useLiveSettings().potsEnabled;
  const [potChoice, setPotChoice] = useState<PotChoice>('all');
  const pot = potsOn ? potChoice : 'all';
  const allModes = useLivePaymentModesWithDeleted();
  // Category filter (header icon, #111): Calendar's own, apart from Home's. Like on Home, Earned and Spent follow the
  // categories but keep both sides; the type narrows the grid and the list. The month's dates always come last.
  const [filter, setFilter] = useState<EntryFilter>({});
  const filterParts = filterCount(filter);
  const filterSheet = useRef<BottomSheetModal>(null);
  const inCategories = useLiveEntries(applyPot({ ...cardFilter(filter), from: startDate, to: endDate }, pot, allModes));
  const entries = useMemo(
    () => (filter.type ? inCategories.filter((e) => e.type === filter.type) : inCategories),
    [inCategories, filter.type],
  );
  const balance = useBalanceAt(endDate, pot);
  const skeleton = useShowSkeleton();

  const total = useMemo(() => filterTotal(inCategories), [inCategories]);
  const { days, maxOut } = useMemo(() => {
    const totals = dailyTotals(entries, month);
    return { days: Object.entries(totals), maxOut: Math.max(0, ...Object.values(totals).map((m) => m.outRupees)) };
  }, [entries, month]);

  const weeks = weekRows([...Array<null>(mondayOffset(month)).fill(null), ...days]);

  // The month's entries under the grid, listed like Home.
  const cats = useById(useLiveCategoriesWithDeleted());
  const modes = useById(allModes);
  const [expanded, toggle] = useExpanded();
  // Paging like Home: about PAGE entries, but a page always finishes the last day it reaches.
  // The month is already loaded for the grid, so this only limits what's rendered.
  const listRef = useRef<FlashListRef<ListRow<Entry>>>(null);
  const [want, setWant] = useState(PAGE);
  useEffect(() => setWant(PAGE), [month, filter]);
  const cut = pageCut(entries, want);
  const rows = useMemo(() => {
    const shown = cut ? entries.filter((e) => e.occurredDate >= cut) : entries;
    return groupRows(dayRows(shown), expanded);
  }, [entries, expanded, cut]);
  const { duration, reduce } = useMotion();
  // The month slides the way it was turned; a new tab or filter lets the content rise.
  const { move, turn, rise } = useMove();
  const changeMonth = (m: string) => { turn(m > month ? 1 : -1); setMonth(m); };
  const changePot = (p: PotChoice) => { rise(); setPotChoice(p); };
  const changeFilter = (update: (f: EntryFilter) => EntryFilter) => { rise(); setFilter(update); };
  const tabs = useFloatingTabs();
  const barScroll = useBarScroll(tabs.onScroll);
  const space = useTabBarSpace();
  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);
  const dayLabel = useCallback((date: string) => {
    const prefix = date === today ? t('home.today') : date === addDays(today, -1) ? t('home.yesterday') : null;
    return prefix ? `${prefix} · ${dayShort(date, t)}` : dayShort(date, t);
  }, [today, t]);

  // Memoised, like renderItem: new options re-render the whole navigator and restart a page transition.
  const options = useMemo(() => ({
    headerRight: () => (
      <View style={styles.actions}>
        <FilterButton count={filterParts} onPress={() => filterSheet.current?.present()} />
        <IconButton icon="magnify" iconColor={colors.ink} accessibilityLabel={t('search.title')} onPress={() => router.push('/search')} />
      </View>
    ),
  }), [colors, t, filterParts]);

  const renderItem = useCallback(({ item, index }: { item: ListRow<Entry>; index: number }) => (
    <Shift move={move} step={index}>{item.kind === 'day' ? (
      <DayHeader label={dayLabel(item.date)} net={item.net} />
    ) : item.kind === 'group' ? (
      <GroupRow groupKey={item.key} type={item.type} entries={item.entries} totalRupees={item.totalRupees}
        category={cats.get(item.categoryId)} expanded={expanded.has(item.key)} onToggle={toggle} />
    ) : item.kind === 'member' ? (
      <Animated.View entering={FadeInUp.duration(duration(MOTION.base))}>
        <MemberRow entry={item.entry} last={item.last} category={cats.get(item.entry.categoryId)} mode={modes.get(item.entry.paymentModeId)} onPress={onPress} />
      </Animated.View>
    ) : (
      <EntryRow entry={item.entry} category={cats.get(item.entry.categoryId)} mode={modes.get(item.entry.paymentModeId)} onPress={onPress} />
    )}</Shift>
  ), [move, dayLabel, cats, modes, expanded, toggle, duration, onPress]);

  const header = (
    <View>
      <MonthPicker month={month} onChange={changeMonth} aboveTabs={potsOn} />
      {potsOn && <View onLayout={tabs.onLayout} style={styles.tabs}><PotTabs value={potChoice} onChange={changePot} /></View>}
      <Shift move={move}><MonthSummary money={total} balance={balance} /></Shift>
      {filterParts > 0 && <FilterChips filter={filter} cats={cats} onChange={changeFilter} style={styles.chips} />}
      <Shift move={move} step={1} style={[styles.gridCard, { backgroundColor: colors.surface, borderColor: colors.hairline, boxShadow: depth(dark).rest }]}>
        <View style={styles.week}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={[styles.weekday, { color: colors.muted, fontFamily: font.semibold }]}>{t(`calendar.weekday.${d}`)}</Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((c, i) => c ? (
              <DayCell key={c[0]} date={c[0]} inRupees={c[1].inRupees} outRupees={c[1].outRupees} maxOut={maxOut} isToday={c[0] === today} isFuture={c[0] > today} />
            ) : <View key={`b${i}`} style={styles.cell} />)}
          </View>
        ))}
        {/* The shades mean spending, so there's nothing to explain while only income shows. */}
        {!incomeOnly(filter, cats) && (
          <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={[styles.legendText, { color: colors.muted, fontFamily: font.medium }]}>{t('calendar.less')}</Text>
            {HEAT.map((h) => (
              <View key={h} style={[styles.swatch, { backgroundColor: mixHex(colors.expense, colors.surface, h), borderColor: colors.hairline }]} />
            ))}
            <Text style={[styles.legendText, { color: colors.muted, fontFamily: font.medium }]}>{t('calendar.more')}</Text>
          </View>
        )}
      </Shift>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Tabs.Screen options={options} />
      {skeleton ? <Skeleton rows={6} /> : (
        <FlashList
          ref={listRef}
          data={rows}
          keyExtractor={rowKey}
          getItemType={(r) => r.kind}
          // FlashList would otherwise move the page to keep the top row in place when All / Cash / Online changes.
          maintainVisibleContentPosition={{ disabled: true }}
          {...barScroll}
          contentContainerStyle={{ paddingBottom: space }}
          ListHeaderComponent={<Rise>{header}</Rise>}
          ListFooterComponent={entries.length >= PAGE ? (
            <View style={styles.footer}>
              {!!cut && (
                <Button mode="outlined" textColor={colors.primary} style={{ borderColor: colors.outline }}
                  // Next page counts from what's shown (newest first, so the first older entry's index).
                  onPress={() => { haptic('selection'); setWant(entries.findIndex((e) => e.occurredDate < cut) + PAGE); }}>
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
          ListEmptyComponent={<LedgerEmpty title={t(filterParts ? 'search.empty' : 'calendar.empty')} />}
          renderItem={renderItem}
        />
      )}
      {potsOn && !skeleton && <FloatingPotTabs tabs={tabs} value={potChoice} onChange={changePot} />}
      <FilterSheet ref={filterSheet} filter={filter} onApply={(f) => changeFilter(() => categoryFilter(f))} categoriesOnly />
    </View>
  );
}

/** Amounts as numbers, not one object, so a cell whose day didn't change skips rendering. */
const DayCell = memo(function DayCell({ date, inRupees, outRupees, maxOut, isToday, isFuture }: {
  date: string; inRupees: number; outRupees: number; maxOut: number; isToday: boolean; isFuture: boolean;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const net = inRupees - outRupees;
  const shade = maxOut ? HEAT[Math.ceil((outRupees / maxOut) * (HEAT.length - 1))] : 0;
  const day = Number(date.slice(-2));
  const has = inRupees > 0 || outRupees > 0;
  const short = shortRupees(Math.abs(net));
  const amount = formatINRWhole(short.rupees);
  const shown = short.unit ? t(`calendar.${short.unit}`, { amount }) + (short.more ? '+' : '') : amount;
  return (
    <View style={styles.cell}>
      <TouchableRipple
        borderless
        onPress={() => router.push({ pathname: '/day/[date]', params: { date } })}
        accessibilityLabel={isToday ? t('calendar.todayLabel', { date }) : date}
        style={[
          styles.dayCell,
          { backgroundColor: shade ? mixHex(colors.expense, colors.surface, shade) : 'transparent', borderColor: isToday ? colors.primary : colors.hairline, borderWidth: isToday ? 2 : 1, boxShadow: isToday ? `0 3px 10px ${colors.primary}4D` : undefined },
          isFuture && styles.future,
        ]}
      >
        <View style={styles.dayInner}>
          <Text style={{ color: isToday ? colors.primary : colors.ink, fontFamily: isToday ? font.num.bold : font.num.semibold, fontSize: 14 }}>{day}</Text>
          {has && (
            <FitText style={{ color: net < 0 ? colors.expense : colors.income, fontFamily: font.num.semibold, fontSize: 10.5 }}>
              {shown}
            </FitText>
          )}
        </View>
      </TouchableRipple>
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  actions: { flexDirection: 'row' },
  tabs: { marginHorizontal: 20, marginBottom: 6 },
  chips: { paddingHorizontal: 16, paddingTop: 12 },
  gridCard: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, paddingHorizontal: 8, paddingTop: 10, paddingBottom: 14, borderRadius: RADIUS.card, borderWidth: 1 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 6, fontSize: 12 },
  cell: { flex: 1, height: 62, padding: 2 },
  dayCell: { flex: 1, borderRadius: CELL_RADIUS },
  dayInner: { flex: 1, justifyContent: 'space-between', paddingTop: 6, paddingBottom: 6, paddingLeft: 5, paddingRight: 3 },
  future: { opacity: 0.45 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 10, marginRight: 6 },
  legendText: { fontSize: 12 },
  swatch: { width: 18, height: 12, borderRadius: 4, borderWidth: 1 },
  footer: { alignItems: 'center', gap: 8, paddingTop: 16 },
  toTop: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  toTopRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
