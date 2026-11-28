import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text, TouchableRipple, useTheme } from 'react-native-paper';
import { MonthPicker } from '../../src/components/MonthPicker';
import { dailyTotals, type Money } from '../../src/domain/reports';
import { istMonthRange, mondayOffset } from '../../src/lib/dates';
import { formatINRWhole } from '../../src/lib/money';
import { useLiveEntries } from '../../src/state/DbProvider';
import { useISTToday } from '../../src/state/useISTToday';
import { useAppColors } from '../../src/theme/theme';
import { useShowSkeleton } from '../../src/sync/useSync';
import { Skeleton } from '../../src/ui/Skeleton';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/** 0..1 → 2-digit hex alpha, for tinting a hex colour. */
const alpha = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');

export default function CalendarScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const today = useISTToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const { startDate, endDate } = istMonthRange(month);
  const entries = useLiveEntries({ from: startDate, to: endDate });
  const skeleton = useShowSkeleton();

  const { days, maxOut } = useMemo(() => {
    const totals = dailyTotals(entries, month);
    return { days: Object.entries(totals), maxOut: Math.max(0, ...Object.values(totals).map((m) => m.outPaise)) };
  }, [entries, month]);

  const blanks = Array.from({ length: mondayOffset(month) }, (_, i) => <View key={`b${i}`} style={styles.cell} />);

  if (skeleton) return <Skeleton rows={6} />;
  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.body}>
      <MonthPicker month={month} onChange={setMonth} />
      <View style={styles.grid}>
        {WEEKDAYS.map((d) => (
          <Text key={d} variant="labelSmall" style={[styles.weekday, { color: theme.colors.onSurfaceVariant }]}>
            {t(`calendar.weekday.${d}`)}
          </Text>
        ))}
        {blanks}
        {days.map(([date, m]) => (
          <DayCell key={date} date={date} money={m} maxOut={maxOut} isToday={date === today} />
        ))}
      </View>
    </ScrollView>
  );
}

const DayCell = memo(function DayCell(
  { date, money, maxOut, isToday }: { date: string; money: Money; maxOut: number; isToday: boolean },
) {
  const theme = useTheme();
  const colors = useAppColors();
  const net = money.outPaise - money.inPaise;
  const shade = maxOut ? money.outPaise / maxOut : 0;
  return (
    <View style={styles.cell}>
      <TouchableRipple
        onPress={() => router.push({ pathname: '/day/[date]', params: { date } })}
        accessibilityLabel={date}
        style={[
          styles.dayCell,
          { backgroundColor: shade ? `${colors.expense}${alpha(0.08 + shade * 0.42)}` : undefined },
          isToday && { borderColor: theme.colors.primary },
        ]}
      >
        <View>
          <Text variant="labelLarge">{Number(date.slice(-2))}</Text>
          {(money.inPaise > 0 || money.outPaise > 0) && (
            <Text variant="labelSmall" numberOfLines={1} adjustsFontSizeToFit style={{ color: net > 0 ? colors.expense : colors.income }}>
              {formatINRWhole(Math.abs(net))}
            </Text>
          )}
        </View>
      </TouchableRipple>
    </View>
  );
});

const styles = StyleSheet.create({
  body: { padding: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 4 },
  cell: { width: `${100 / 7}%`, aspectRatio: 0.8, padding: 2 },
  dayCell: { flex: 1, borderRadius: 8, padding: 4, borderColor: 'transparent', borderWidth: 2 },
});
