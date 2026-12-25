import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { editInitial, useAddSheet } from '../../src/components/AddSheet';
import { DayHeader } from '../../src/components/DayHeader';
import { EntryRow } from '../../src/components/EntryRow';
import { FilterSheet } from '../../src/components/FilterSheet';
import type { EntryFilter } from '../../src/db/repo/entries';
import type { Entry } from '../../src/db/schema';
import { filterFromParams } from '../../src/domain/filterParams';
import { groupByDay } from '../../src/domain/home';
import { filterTotal } from '../../src/domain/reports';
import { dayMonth, dayShort, presetName } from '../../src/i18n';
import { formatINR, formatINRWhole } from '../../src/lib/money';
import { useById, useLiveCategoriesWithDeleted, useLivePaymentModesWithDeleted, useLiveSums, usePagedEntries } from '../../src/state/DbProvider';
import { useT } from '../../src/theme/theme';
import { RADIUS } from '../../src/theme/tokens';
import { useTabBarSpace } from '../../src/ui/barScroll';
import { FitText } from '../../src/ui/FitText';
import { useKeyboardInset } from '../../src/ui/keyboard';
import { LedgerEmpty } from '../../src/ui/LedgerEmpty';

const DEBOUNCE_MS = 250;
/** Entries read at a time; scrolling near the end reads the next ones. */
const PAGE = 40;

type Row = { kind: 'day'; date: string; net: number } | { kind: 'entry'; entry: Entry };
type Chip = { key: string; label: string; remove: (f: EntryFilter) => EntryFilter };

// Lives in the tab navigator, so it stays mounted: remount on new params so a fresh link
// (e.g. a Reports donut slice) resets the filter state seeded below.
export default function SearchRoute() {
  const params = useLocalSearchParams();
  return <SearchScreen key={JSON.stringify(params)} />;
}

function SearchScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  // The totals sit above the tab bar, or above the keyboard while typing (no tab bar then).
  const typing = useKeyboardInset() > 0;
  const space = useTabBarSpace();
  const params = useLocalSearchParams();
  const { openAddSheet } = useAddSheet();
  const sheet = useRef<BottomSheetModal>(null);

  const [filter, setFilter] = useState<EntryFilter>(() => filterFromParams(params));
  const [query, setQuery] = useState(filter.text ?? '');
  useEffect(() => {
    const id = setTimeout(() => setFilter((f) => ({ ...f, text: query.trim() || undefined })), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [query]);

  const [want, setWant] = useState(PAGE);
  useEffect(() => setWant(PAGE), [filter]);
  const { rows: results, cut } = usePagedEntries(filter, want);
  // The bar at the bottom covers every match, not just the pages read so far.
  const sums = useLiveSums(filter);
  // Including deleted: old entries keep their category's name and icon (#19).
  const catList = useLiveCategoriesWithDeleted();
  const modeList = useLivePaymentModesWithDeleted();
  const cats = useById(catList);
  const modes = useById(modeList);
  const total = useMemo(() => filterTotal(sums), [sums]);
  const count = sums.reduce((n, s) => n + s.count, 0);
  const rows = useMemo<Row[]>(
    () => groupByDay(results).flatMap((g) => [{ kind: 'day' as const, date: g.date, net: g.netRupees }, ...g.entries.map((entry) => ({ kind: 'entry' as const, entry }))]),
    [results],
  );
  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);

  // Every active filter (but the text) as a removable chip.
  const chips: Chip[] = [];
  if (filter.type) chips.push({ key: 'type', label: t(`add.${filter.type}`), remove: (f) => ({ ...f, type: undefined }) });
  for (const id of filter.categoryIds ?? []) {
    const c = cats.get(id);
    if (c) chips.push({ key: `c${id}`, label: presetName('category', c), remove: (f) => ({ ...f, categoryIds: f.categoryIds?.filter((x) => x !== id) }) });
  }
  for (const id of filter.paymentModeIds ?? []) {
    const m = modes.get(id);
    if (m) chips.push({ key: `m${id}`, label: presetName('paymentMode', m), remove: (f) => ({ ...f, paymentModeIds: f.paymentModeIds?.filter((x) => x !== id) }) });
  }
  if (filter.from || filter.to) {
    const d = (ymd?: string) => (ymd ? dayMonth(ymd, t) : '…');
    chips.push({ key: 'date', label: `${d(filter.from)} – ${d(filter.to)}`, remove: (f) => ({ ...f, from: undefined, to: undefined }) });
  }
  if (filter.minRupees != null || filter.maxRupees != null) {
    const a = (p?: number) => (p != null ? formatINRWhole(p) : '…');
    chips.push({ key: 'amt', label: `${a(filter.minRupees)} – ${a(filter.maxRupees)}`, remove: (f) => ({ ...f, minRupees: undefined, maxRupees: undefined }) });
  }
  const n = chips.length;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <View style={[styles.field, { backgroundColor: colors.container, borderColor: colors.hairline }]}>
          <MaterialCommunityIcons name="magnify" size={22} color={colors.muted} />
          <TextInput
            placeholder={t('search.placeholder')}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t('search.placeholder')}
            value={query}
            onChangeText={setQuery}
            autoFocus={!n}
            style={[styles.input, { color: colors.ink, fontFamily: font.medium }]}
          />
          {!!query && <MaterialCommunityIcons name="close" size={20} color={colors.muted} onPress={() => setQuery('')} accessibilityLabel={t('search.reset')} />}
        </View>
        <TouchableRipple
          borderless
          accessibilityRole="button"
          accessibilityLabel={n ? t('search.filtersActive', { count: n }) : t('search.filters')}
          onPress={() => sheet.current?.present()}
          style={[styles.filterBtn, { backgroundColor: colors.primaryContainer }]}
        >
          <View>
            <MaterialCommunityIcons name="tune-variant" size={22} color={colors.onPrimaryContainer} />
          </View>
        </TouchableRipple>
        {n > 0 && (
          <Text style={[styles.badge, { backgroundColor: colors.expense, color: colors.background, fontFamily: font.num.bold }]}>{n}</Text>
        )}
      </View>
      {n > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
          {chips.map((c) => (
            <TouchableRipple
              key={c.key}
              borderless
              accessibilityLabel={t('search.removeFilter', { name: c.label })}
              onPress={() => setFilter(c.remove)}
              style={[styles.chip, { borderColor: colors.primary, backgroundColor: colors.primaryContainer }]}
            >
              <View style={styles.chipIn}>
                <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.semibold, fontSize: 13 }}>{c.label}</Text>
                <MaterialCommunityIcons name="close" size={16} color={colors.onPrimaryContainer} />
              </View>
            </TouchableRipple>
          ))}
        </ScrollView>
      )}
      <FlashList
        data={rows}
        onEndReached={cut ? () => setWant(results.length + PAGE) : undefined}
        onEndReachedThreshold={1}
        contentContainerStyle={styles.listPad}
        keyExtractor={(r) => (r.kind === 'day' ? `d${r.date}` : r.entry.id)}
        getItemType={(r) => r.kind}
        ListEmptyComponent={<LedgerEmpty title={t('search.empty')} />}
        renderItem={({ item }) =>
          item.kind === 'day' ? <DayHeader label={dayShort(item.date, t)} net={item.net} /> : (
            <EntryRow entry={item.entry} category={cats.get(item.entry.categoryId)} mode={modes.get(item.entry.paymentModeId)} onPress={onPress} />
          )
        }
      />
      <View style={[styles.totalBar, { backgroundColor: colors.surface, borderTopColor: colors.hairline, paddingBottom: typing ? 16 : space }]}>
        <Text style={[styles.flex, { color: colors.ink, fontFamily: font.semibold, fontSize: 15 }]}>{t('search.count', { count })}</Text>
        <FitText style={[styles.sum, { color: colors.income, fontFamily: font.num.bold }]}>{`+${formatINR(total.inRupees)}`}</FitText>
        <FitText style={[styles.sum, { color: colors.expense, fontFamily: font.num.bold }]}>{`−${formatINR(total.outRupees)}`}</FitText>
      </View>
      <FilterSheet ref={sheet} filter={filter} onApply={setFilter} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 4 },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  input: { flex: 1, fontSize: 16, padding: 0 },
  filterBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 2, right: 16, minWidth: 18, height: 18, borderRadius: 9, fontSize: 11, lineHeight: 18, textAlign: 'center', overflow: 'hidden' },
  chipsScroll: { flexGrow: 0, flexShrink: 0 }, // a horizontal ScrollView otherwise grows to fill the column and pushes the list down
  chips: { gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  chip: { height: 32, paddingLeft: 12, paddingRight: 8, borderRadius: RADIUS.chip, borderWidth: 1, justifyContent: 'center' },
  chipIn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  listPad: { paddingBottom: 16 },
  flex: { flex: 1 },
  sum: { flexShrink: 1, fontSize: 15, fontVariant: ['tabular-nums'] },
  totalBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 16, borderTopWidth: 1 },
});
