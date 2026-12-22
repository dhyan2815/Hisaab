import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { monthLabel } from '../i18n';
import { nextMonth, prevMonth } from '../lib/dates';
import { useT } from '../theme/theme';

/** ‹ November 2026 › — month is YYYY-MM (IST). */
export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  return (
    <View pointerEvents="box-none" style={styles.row}>
      <IconButton icon="chevron-left" iconColor={colors.ink} accessibilityLabel={t('calendar.prevMonth')} onPress={() => onChange(prevMonth(month))} />
      <Text accessibilityLiveRegion="polite" style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 18 }}>{monthLabel(month)}</Text>
      <IconButton icon="chevron-right" iconColor={colors.ink} accessibilityLabel={t('calendar.nextMonth')} onPress={() => onChange(nextMonth(month))} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 } });
