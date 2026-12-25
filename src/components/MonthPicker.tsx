import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';
import Animated, { FadeIn } from 'react-native-reanimated';
import { monthLabel, monthShort } from '../i18n';
import { nextMonth, prevMonth } from '../lib/dates';
import { useISTToday } from '../state/useISTToday';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { depth } from '../ui/depth';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';

/**
 * How far the month row overlaps the tabs so 20 dp is left between the month's name and the tab words. The two rows
 * are 52 and 44 tall with their text centred; bigger system fonts fill that space, so the overlap shrinks with them.
 */
const tuck = (fontScale: number) => Math.min(0, 11 * fontScale + 8.5 * Math.min(fontScale, 1.4) + 20 - (52 + 44) / 2);

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

/**
 * ‹ November 2026 › — month is YYYY-MM (IST). The arrows step one month; tapping the name drops a year and month
 * grid under the row, closed by a tap outside or Back. The chosen month is filled; the current one, if another is
 * chosen, has a border. `aboveTabs` tucks the row into the PotTabs that follow it.
 */
export function MonthPicker({ month, onChange, aboveTabs }: { month: string; onChange: (m: string) => void; aboveTabs?: boolean }) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const { fontScale } = useWindowDimensions();
  const { duration } = useMotion();
  const thisMonth = useISTToday().slice(0, 7);
  const overlap = aboveTabs ? tuck(fontScale) : 0;
  const row = useRef<ComponentRef<typeof View>>(null);
  // The year shown in the open grid; null while closed.
  const [year, setYear] = useState<number | null>(null);
  const [top, setTop] = useState(0);
  const open = () => {
    haptic('selection');
    row.current?.measureInWindow?.((_x, y, _w, h) => setTop(y + h));
    setYear(Number(month.slice(0, 4)));
  };
  const close = () => setYear(null);
  const pick = (m: string) => {
    haptic('selection');
    close();
    if (m !== month) onChange(m);
  };
  return (
    // Drawn over the tabs, so the arrows keep their whole tap area; box-none lets the tabs be tapped around them.
    <View ref={row} collapsable={false} pointerEvents="box-none" style={[styles.row, aboveTabs && { zIndex: 1, marginBottom: overlap }]}>
      <IconButton icon="chevron-left" iconColor={colors.ink} accessibilityLabel={t('calendar.prevMonth')} onPress={() => onChange(prevMonth(month))} />
      <Pressable accessibilityRole="button" accessibilityLabel={t('calendar.pickMonth', { month: monthLabel(month) })}
        accessibilityState={{ expanded: year !== null }} onPress={open}
        // Its tap area stops where the tabs begin; the padding keeps the name centred with the arrows.
        style={[styles.title, { height: 52 + overlap, paddingTop: -overlap }]}>
        <Text accessibilityLiveRegion="polite" style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 18 }}>{monthLabel(month)}</Text>
        <MaterialCommunityIcons name={year === null ? 'menu-down' : 'menu-up'} size={20} color={colors.muted} />
      </Pressable>
      <IconButton icon="chevron-right" iconColor={colors.ink} accessibilityLabel={t('calendar.nextMonth')} onPress={() => onChange(nextMonth(month))} />
      {year !== null && (
        <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={close} style={StyleSheet.absoluteFill} />
          <Animated.View entering={FadeIn.duration(duration(MOTION.base))}
            style={[styles.panel, { top, backgroundColor: colors.surface, borderColor: colors.hairline, boxShadow: depth(dark).float }]}>
            <View style={styles.years}>
              <IconButton icon="chevron-left" iconColor={colors.ink} accessibilityLabel={t('calendar.prevYear')} onPress={() => setYear(year - 1)} />
              <Text style={{ color: colors.ink, fontFamily: font.num.semibold, fontSize: 16 }}>{year}</Text>
              <IconButton icon="chevron-right" iconColor={colors.ink} accessibilityLabel={t('calendar.nextYear')} onPress={() => setYear(year + 1)} />
            </View>
            <View style={styles.months}>
              {MONTHS.map((mm) => {
                const m = `${year}-${mm}`;
                const on = m === month;
                return (
                  <View key={mm} style={styles.cell}>
                    <TouchableRipple borderless accessibilityRole="button" accessibilityState={{ selected: on }}
                      accessibilityLabel={monthLabel(m)} onPress={() => pick(m)} style={[styles.month, on ? { backgroundColor: colors.primary } : m === thisMonth && { borderWidth: 2, borderColor: colors.primary }]}>
                      <Text style={{ color: on ? colors.onPrimary : colors.ink, fontFamily: on ? font.bold : font.medium, fontSize: 14 }}>{monthShort(m)}</Text>
                    </TouchableRipple>
                  </View>
                );
              })}
            </View>
          </Animated.View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  title: { flex: 1, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  panel: { position: 'absolute', alignSelf: 'center', width: 312, padding: 8, borderRadius: RADIUS.card, borderWidth: 1 },
  years: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  months: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '25%', padding: 3 },
  month: { height: 44, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
});
