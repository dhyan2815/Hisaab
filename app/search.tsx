import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Badge, IconButton, Searchbar, Surface, Text, useTheme } from 'react-native-paper';
import { editInitial, useAddSheet } from '../src/components/AddSheet';
import { EntryRow } from '../src/components/EntryRow';
import { FilterSheet } from '../src/components/FilterSheet';
import type { EntryFilter } from '../src/db/repo/entries';
import type { Entry } from '../src/db/schema';
import { filterFromParams } from '../src/domain/filterParams';
import { filterTotal } from '../src/domain/reports';
import { formatINR } from '../src/lib/money';
import { byId, useLiveCategories, useLiveEntries, useLivePaymentModes } from '../src/state/DbProvider';
import { useAppColors } from '../src/theme/theme';

const DEBOUNCE_MS = 250;

/** Active filters other than text, for the badge on the filter button. */
const activeCount = (f: EntryFilter) =>
  [f.type, f.categoryIds?.length, f.paymentModeIds?.length, f.from || f.to, f.minPaise != null || f.maxPaise != null].filter(Boolean).length;

export default function SearchScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useAppColors();
  const params = useLocalSearchParams();
  const { openAddSheet } = useAddSheet();
  const sheet = useRef<BottomSheetModal>(null);

  const [filter, setFilter] = useState<EntryFilter>(() => filterFromParams(params));
  const [query, setQuery] = useState(filter.text ?? '');
  useEffect(() => {
    const id = setTimeout(() => setFilter((f) => ({ ...f, text: query.trim() || undefined })), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [query]);

  const results = useLiveEntries(filter);
  const cats = byId(useLiveCategories());
  const modes = byId(useLivePaymentModes());
  const total = useMemo(() => filterTotal(results), [results]);
  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);
  const n = activeCount(filter);

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: t('search.title') }} />
      <View style={styles.top}>
        <Searchbar
          placeholder={t('search.placeholder')}
          value={query}
          onChangeText={setQuery}
          style={styles.flex}
          autoFocus={!n}
        />
        <View>
          <IconButton icon="filter-variant" mode="contained-tonal" accessibilityLabel={t('search.filters')} onPress={() => sheet.current?.present()} />
          {n > 0 && <Badge style={styles.badge}>{n}</Badge>}
        </View>
      </View>
      <FlashList
        data={results}
        keyExtractor={(e) => e.id}
        ListEmptyComponent={<Text style={styles.empty}>{t('search.empty')}</Text>}
        renderItem={({ item }) => (
          <EntryRow entry={item} category={cats.get(item.categoryId)} mode={modes.get(item.paymentModeId)} onPress={onPress} />
        )}
      />
      <Surface elevation={2} style={styles.totalBar}>
        <Text variant="labelLarge">{t('search.count', { count: results.length })}</Text>
        <Text variant="titleSmall" style={{ color: colors.income }}>{`+${formatINR(total.inPaise)}`}</Text>
        <Text variant="titleSmall" style={{ color: colors.expense }}>{`−${formatINR(total.outPaise)}`}</Text>
      </Surface>
      <FilterSheet ref={sheet} filter={filter} onApply={setFilter} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 12 },
  flex: { flex: 1 },
  badge: { position: 'absolute', top: 2, right: 2 },
  empty: { textAlign: 'center', padding: 32 },
  totalBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
});
