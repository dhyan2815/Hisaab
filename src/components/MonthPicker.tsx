import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { monthLabel } from '../i18n';
import { nextMonth, prevMonth } from '../lib/dates';
import { useT } from '../theme/theme';

/**
 * How far the month row overlaps the tabs so 10 dp is left between the month's name and the tab words. The two rows
 * are 52 and 44 tall with their text centred; bigger system fonts fill that space, so the overlap shrinks with them.
 */
const tuck = (fontScale: number) => Math.min(0, 11 * fontScale + 8.5 * Math.min(fontScale, 1.4) + 10 - (52 + 44) / 2);

/** ‹ November 2026 › — month is YYYY-MM (IST). `aboveTabs` tucks it into the PotTabs row that follows it. */
export function MonthPicker({ month, onChange, aboveTabs }: { month: string; onChange: (m: string) => void; aboveTabs?: boolean }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { fontScale } = useWindowDimensions();
  return (
    // Drawn over the tabs, so the arrows keep their whole tap area; box-none lets the tabs be tapped around them.
    <View pointerEvents="box-none" style={[styles.row, aboveTabs && { zIndex: 1, marginBottom: tuck(fontScale) }]}>
      <IconButton icon="chevron-left" iconColor={colors.ink} accessibilityLabel={t('calendar.prevMonth')} onPress={() => onChange(prevMonth(month))} />
      <Text accessibilityLiveRegion="polite" style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 18 }}>{monthLabel(month)}</Text>
      <IconButton icon="chevron-right" iconColor={colors.ink} accessibilityLabel={t('calendar.nextMonth')} onPress={() => onChange(nextMonth(month))} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 } });
