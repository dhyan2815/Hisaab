import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { editInitial, useAddSheet } from '../../../src/components/AddSheet';
import { EntryRow } from '../../../src/components/EntryRow';
import { useMoveMoney } from '../../../src/components/MoveMoneySheet';
import { TransferRow } from '../../../src/components/TransferRow';
import { dayRows } from '../../../src/domain/home';
import type { Entry } from '../../../src/db/schema';
import { dailyTotals } from '../../../src/domain/reports';
import { formatISTDate, istDateTime, toISTHourMinute, weekdayKey } from '../../../src/lib/dates';
import {
  byId, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings, useLiveTransfers,
} from '../../../src/state/DbProvider';
import { useISTToday } from '../../../src/state/useISTToday';
import { useT } from '../../../src/theme/theme';
import { RADIUS } from '../../../src/theme/tokens';
import { AddFab } from '../../../src/ui/AddFab';
import { AnimatedAmount } from '../../../src/ui/AnimatedAmount';
import { mixHex } from '../../../src/ui/avatar';
import { HeaderTitle } from '../../../src/ui/header';
import { LedgerEmpty } from '../../../src/ui/LedgerEmpty';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NEVER = { from: '9999-12-31', to: '0000-01-01' }; // empty range for a bad URL param

export default function DayScreen() {
  const { date: raw } = useLocalSearchParams<{ date: string }>();
  const date = raw && DATE.test(raw) ? raw : null;
  const { t } = useTranslation();
  const theme = useT();
  const { colors, font } = theme;
  const today = useISTToday();
  const { openAddSheet } = useAddSheet();
  const entries = useLiveEntries(date ? { from: date, to: date } : NEVER);
  // Including deleted: old entries keep their category's name and icon (#19).
  const cats = byId(useLiveCategoriesWithDeleted());
  const modes = byId(useLivePaymentModesWithDeleted());
  const potsOn = !!useLiveSettings().potsEnabled;
  // Transfers (#19) list with the day's entries but never count in its in/out totals.
  const transfers = useLiveTransfers(date && potsOn ? { from: date, to: date } : NEVER);
  const items = useMemo(() => dayRows(entries, transfers).filter((r) => r.kind !== 'day'), [entries, transfers]);
  const { openMoveMoney } = useMoveMoney();
  const totals = useMemo(() => (date ? dailyTotals(entries, date.slice(0, 7))[date] : undefined), [entries, date]);

  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);

  if (!date || !totals) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <LedgerEmpty title={t('day.invalid')} />
      </View>
    );
  }

  const isToday = date === today;
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <HeaderTitle
              title={formatISTDate(istDateTime(date, '12:00'))}
              subtitle={`${t(`weekdays.${weekdayKey(date)}`)} · ${t('search.count', { count: entries.length })}`}
              theme={theme}
            />
          ),
        }}
      />
      <FlashList
        data={items}
        keyExtractor={(r) => (r.kind === 'transfer' ? `t${r.transfer.id}` : r.kind === 'entry' ? r.entry.id : '')}
        getItemType={(r) => r.kind}
        contentContainerStyle={styles.listPad}
        ListHeaderComponent={
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <View
              accessibilityElementsHidden
              style={[styles.tile, {
                backgroundColor: totals.outRupees ? mixHex(colors.expense, colors.surface, 0.26) : colors.container,
                borderColor: isToday ? colors.primary : colors.hairline,
                borderWidth: isToday ? 2 : 1,
              }]}
            >
              <Text style={{ color: isToday ? colors.primary : colors.ink, fontFamily: font.num.bold, fontSize: 26 }}>{Number(date.slice(-2))}</Text>
            </View>
            <View style={styles.total}>
              <Text style={[styles.label, { color: colors.muted, fontFamily: font.semibold }]}>{t('home.in')}</Text>
              <AnimatedAmount rupees={totals.inRupees} type="income" style={styles.amount} />
            </View>
            <View style={styles.total}>
              <Text style={[styles.label, { color: colors.muted, fontFamily: font.semibold }]}>{t('home.out')}</Text>
              <AnimatedAmount rupees={totals.outRupees} type="expense" prefix="−" style={styles.amount} />
            </View>
          </View>
        }
        ListEmptyComponent={<LedgerEmpty title={t('day.empty')} />}
        renderItem={({ item }) => (item.kind === 'transfer' ? (
          <TransferRow transfer={item.transfer} onPress={openMoveMoney} />
        ) : item.kind === 'entry' ? (
          <EntryRow entry={item.entry} category={cats.get(item.entry.categoryId)} mode={modes.get(item.entry.paymentModeId)} onPress={onPress} />
        ) : null)}
      />
      {/* Pre-fills this date with the current IST time. */}
      <AddFab label={t('tabs.add')} bottom={24} onPress={() => openAddSheet({ occurredAt: istDateTime(date, toISTHourMinute(new Date())) })} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listPad: { paddingBottom: 104 },
  card: { marginHorizontal: 16, marginTop: 4, marginBottom: 10, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: RADIUS.card, borderWidth: 1 },
  tile: { width: 64, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  total: { flex: 1, gap: 6 },
  label: { fontSize: 13 },
  amount: { fontSize: 22 },
});
