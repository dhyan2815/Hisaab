import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { monthLabel } from '../i18n';
import { nextMonth, prevMonth } from '../lib/dates';

/** ‹ November 2026 › — month is YYYY-MM (IST). */
export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <IconButton icon="chevron-left" accessibilityLabel={t('calendar.prevMonth')} onPress={() => onChange(prevMonth(month))} />
      <Text variant="titleMedium" accessibilityLiveRegion="polite">{monthLabel(month)}</Text>
      <IconButton icon="chevron-right" accessibilityLabel={t('calendar.nextMonth')} onPress={() => onChange(nextMonth(month))} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' } });
