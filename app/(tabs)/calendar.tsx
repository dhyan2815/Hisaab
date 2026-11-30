import { router, Tabs } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';
import { useAddSheet } from '../../src/components/AddSheet';
import { MonthPicker } from '../../src/components/MonthPicker';
import { MonthSummary } from '../../src/components/MonthSummary';
import { PotFilter, type PotChoice } from '../../src/components/PotFilter';
import { applyPot } from '../../src/domain/pots';
import { dailyTotals, filterTotal, type Money } from '../../src/domain/reports';
import { istMonthRange, mondayOffset } from '../../src/lib/dates';
import { formatINRWhole } from '../../src/lib/money';
import { useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings } from '../../src/state/DbProvider';
import { useBalanceAt } from '../../src/state/useBalanceAt';
import { useISTToday } from '../../src/state/useISTToday';
import { useShowSkeleton } from '../../src/sync/useSync';
import { useT } from '../../src/theme/theme';
import { AddFab } from '../../src/ui/AddFab';
import { mixHex } from '../../src/ui/avatar';
import { Skeleton } from '../../src/ui/Skeleton';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
/** Heat steps: expense blended into the surface by spend relative to the month's top day. */
const HEAT = [0, 0.12, 0.24, 0.36, 0.46];
const CELL_RADIUS = 16;

export default function CalendarScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { openAddSheet } = useAddSheet();
  const today = useISTToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const { startDate, endDate } = istMonthRange(month);
  // Cash vs Online (#19): narrows Earned, Spent, Balance and the heat-map to one pot.
  const potsOn = !!useLiveSettings().potsEnabled;
  const [potChoice, setPotChoice] = useState<PotChoice>('all');
  const pot = potsOn ? potChoice : 'all';
  const allModes = useLivePaymentModesWithDeleted();
  const entries = useLiveEntries(applyPot({ from: startDate, to: endDate }, pot, allModes));
  const balance = useBalanceAt(endDate, pot);
  const skeleton = useShowSkeleton();

  const { days, maxOut, total } = useMemo(() => {
    const totals = dailyTotals(entries, month);
    return { days: Object.entries(totals), maxOut: Math.max(0, ...Object.values(totals).map((m) => m.outRupees)), total: filterTotal(entries) };
  }, [entries, month]);

  const blanks = Array.from({ length: mondayOffset(month) }, (_, i) => <View key={`b${i}`} style={styles.cell} />);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <IconButton icon="magnify" iconColor={colors.ink} accessibilityLabel={t('search.title')} onPress={() => router.push('/search')} />
          ),
        }}
      />
      {skeleton ? <Skeleton rows={6} /> : (
        <ScrollView contentContainerStyle={styles.body}>
          <MonthPicker month={month} onChange={setMonth} />
          {potsOn && <PotFilter value={potChoice} onChange={setPotChoice} />}
          <MonthSummary money={total} balance={balance} />
          <View style={styles.gridWrap}>
            <View style={styles.grid}>
              {WEEKDAYS.map((d) => (
                <Text key={d} style={[styles.weekday, { color: colors.muted, fontFamily: font.semibold }]}>{t(`calendar.weekday.${d}`)}</Text>
              ))}
              {blanks}
              {days.map(([date, m]) => (
                <DayCell key={date} date={date} money={m} maxOut={maxOut} isToday={date === today} isFuture={date > today} />
              ))}
            </View>
            <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text style={[styles.legendText, { color: colors.muted, fontFamily: font.medium }]}>{t('calendar.less')}</Text>
              {HEAT.map((h) => (
                <View key={h} style={[styles.swatch, { backgroundColor: mixHex(colors.expense, colors.surface, h), borderColor: colors.hairline }]} />
              ))}
              <Text style={[styles.legendText, { color: colors.muted, fontFamily: font.medium }]}>{t('calendar.more')}</Text>
            </View>
          </View>
        </ScrollView>
      )}
      <AddFab label={t('tabs.add')} onPress={() => openAddSheet()} />
    </View>
  );
}

const DayCell = memo(function DayCell({ date, money, maxOut, isToday, isFuture }: {
  date: string; money: Money; maxOut: number; isToday: boolean; isFuture: boolean;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const net = money.inRupees - money.outRupees;
  const shade = maxOut ? HEAT[Math.ceil((money.outRupees / maxOut) * (HEAT.length - 1))] : 0;
  const day = Number(date.slice(-2));
  const has = money.inRupees > 0 || money.outRupees > 0;
  return (
    <View style={styles.cell}>
      <TouchableRipple
        borderless
        onPress={() => router.push({ pathname: '/day/[date]', params: { date } })}
        accessibilityLabel={isToday ? t('calendar.todayLabel', { date }) : date}
        style={[
          styles.dayCell,
          { backgroundColor: shade ? mixHex(colors.expense, colors.surface, shade) : 'transparent', borderColor: isToday ? colors.primary : colors.hairline, borderWidth: isToday ? 2 : 1 },
          isFuture && styles.future,
        ]}
      >
        <View style={styles.dayInner}>
          <Text style={{ color: isToday ? colors.primary : colors.ink, fontFamily: isToday ? font.num.bold : font.num.semibold, fontSize: 14 }}>{day}</Text>
          {has && (
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: net < 0 ? colors.expense : colors.income, fontFamily: font.num.semibold, fontSize: 10.5 }}>
              {formatINRWhole(Math.abs(net))}
            </Text>
          )}
        </View>
      </TouchableRipple>
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingBottom: 96 },
  gridWrap: { paddingHorizontal: 12, paddingTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 6, fontSize: 12 },
  cell: { width: `${100 / 7}%`, height: 62, padding: 2 },
  dayCell: { flex: 1, borderRadius: CELL_RADIUS },
  dayInner: { flex: 1, justifyContent: 'space-between', paddingTop: 6, paddingBottom: 6, paddingLeft: 6, paddingRight: 4 },
  future: { opacity: 0.45 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 10 },
  legendText: { fontSize: 12 },
  swatch: { width: 18, height: 12, borderRadius: 4, borderWidth: 1 },
});
