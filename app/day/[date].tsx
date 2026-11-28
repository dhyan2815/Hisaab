import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Card, FAB, Text, useTheme } from 'react-native-paper';
import { editInitial, useAddSheet } from '../../src/components/AddSheet';
import { EntryRow } from '../../src/components/EntryRow';
import type { Entry } from '../../src/db/schema';
import { dailyTotals } from '../../src/domain/reports';
import { formatISTDate, istDateTime, toISTHourMinute } from '../../src/lib/dates';
import { byId, useLiveCategories, useLiveEntries, useLivePaymentModes } from '../../src/state/DbProvider';
import { AnimatedAmount } from '../../src/ui/AnimatedAmount';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NEVER = { from: '9999-12-31', to: '0000-01-01' }; // empty range for a bad URL param

export default function DayScreen() {
  const { date: raw } = useLocalSearchParams<{ date: string }>();
  const date = raw && DATE.test(raw) ? raw : null;
  const { t } = useTranslation();
  const theme = useTheme();
  const { openAddSheet } = useAddSheet();
  const entries = useLiveEntries(date ? { from: date, to: date } : NEVER);
  const cats = byId(useLiveCategories());
  const modes = byId(useLivePaymentModes());
  const totals = useMemo(() => (date ? dailyTotals(entries, date.slice(0, 7))[date] : undefined), [entries, date]);

  const onPress = useCallback((e: Entry) => openAddSheet(editInitial(e)), [openAddSheet]);

  if (!date || !totals) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
        <Text style={styles.empty}>{t('day.invalid')}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: formatISTDate(istDateTime(date, '12:00')) }} />
      <FlashList
        data={entries}
        keyExtractor={(e) => e.id}
        ListHeaderComponent={
          <Card mode="contained" style={styles.header}>
            <Card.Content style={styles.totals}>
              <View style={styles.total}>
                <Text variant="labelMedium">{t('home.in')}</Text>
                <AnimatedAmount paise={totals.inPaise} type="income" style={styles.amount} />
              </View>
              <View style={styles.total}>
                <Text variant="labelMedium">{t('home.out')}</Text>
                <AnimatedAmount paise={totals.outPaise} type="expense" style={styles.amount} />
              </View>
            </Card.Content>
          </Card>
        }
        ListEmptyComponent={<Text style={styles.empty}>{t('day.empty')}</Text>}
        renderItem={({ item }) => (
          <EntryRow entry={item} category={cats.get(item.categoryId)} mode={modes.get(item.paymentModeId)} onPress={onPress} />
        )}
      />
      <FAB
        icon="plus"
        style={styles.fab}
        accessibilityLabel={t('tabs.add')}
        onPress={() => openAddSheet({ occurredAt: istDateTime(date, toISTHourMinute(new Date())) })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { margin: 16 },
  totals: { flexDirection: 'row', justifyContent: 'space-around' },
  total: { alignItems: 'center' },
  amount: { fontSize: 18, fontWeight: '600' },
  empty: { textAlign: 'center', padding: 32 },
  fab: { position: 'absolute', right: 16, bottom: 24 },
});
