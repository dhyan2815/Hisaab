import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import type { CalendarDay as Day } from '../domain/calendar';
import { dayShort } from '../i18n';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';
import { mixHex } from '../ui/avatar';
import { HEAT, heatFill, heatText } from '../ui/heat';

const TILE_RADIUS = 13;
const BADGE = 16;

/** The green "+" of a day with income. More than one income puts a second badge's edge below it. */
function EarnedBadge({ several = false }: { several?: boolean }) {
  const { colors } = useT();
  return (
    <View>
      {several && <View style={[styles.badge, styles.badgeEdge, { backgroundColor: mixHex(colors.income, colors.surface, 0.75) }]} />}
      {several && <View style={[styles.badge, styles.badgeGap, { backgroundColor: colors.surface }]} />}
      <View style={[styles.badge, { backgroundColor: colors.income }]}>
        <MaterialCommunityIcons name="plus" size={12} color={colors.surface} />
      </View>
    </View>
  );
}

/**
 * One date: no amounts, only signs (#111 opens the day). Darker = more spent, "+" = earned, and a stacked edge, on the
 * date or on the "+", = more than one. Primitives, not one object, so a cell whose day didn't change skips rendering.
 */
export const CalendarDay = memo(function CalendarDay({ date, inRupees, outRupees, tier, incomes, expenses, isToday, isFuture }: Day & {
  isToday: boolean; isFuture: boolean;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const count = incomes + expenses;
  const shade = HEAT[tier];
  // The signs, in words.
  const label = [
    isToday ? t('calendar.todayLabel', { date: dayShort(date, t) }) : dayShort(date, t),
    expenses > 0 && `${t('reports.spent')} ${formatINR(outRupees)}`,
    incomes > 0 && `${t('reports.earned')} ${formatINR(inRupees)}`,
    count > 0 && t('search.count', { count }),
  ].filter(Boolean).join(', ');
  return (
    <View style={styles.cell}>
      {/* Hidden from screen readers: the touchable's label already says all of it. */}
      <View style={[styles.tileBox, isFuture && styles.future]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {expenses > 1 && <View style={[styles.edge, { backgroundColor: colors.surface, borderColor: mixHex(colors.expense, colors.surface, 0.45) }]} />}
        <View style={[
          styles.tile,
          { backgroundColor: tier ? heatFill(colors, shade) : 'transparent' },
          // Income only: no shade, so a thin outline holds the badge. Days without entries are only a number.
          isToday ? { borderWidth: 2, borderColor: colors.primary } : count > 0 && !tier && { borderWidth: 1, borderColor: colors.hairline },
        ]}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{
            color: isToday ? heatText(colors, colors.primary, shade) : count ? colors.ink : colors.muted,
            fontFamily: isToday ? font.num.bold : count && tier < 4 ? font.num.medium : font.num.semibold,
            fontSize: 15,
          }}>{Number(date.slice(-2))}</Text>
        </View>
        {incomes > 0 && (
          <View style={[styles.corner, { backgroundColor: colors.surface }, incomes > 1 && styles.cornerSeveral]}>
            <EarnedBadge several={incomes > 1} />
          </View>
        )}
      </View>
      {/* On top and the size of the cell: a full-size target, and the ripple doesn't clip the badge. */}
      <TouchableRipple borderless style={[StyleSheet.absoluteFill, styles.touch]} accessibilityRole="button" accessibilityLabel={label}
        onPress={() => router.push({ pathname: '/day/[date]', params: { date } })}>
        <View />
      </TouchableRipple>
    </View>
  );
});

/** What the signs mean. The shades mean spending, so `spending` is off while only income shows, and the stacked edge is then green. */
export function CalendarLegend({ spending }: { spending: boolean }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const pileEdge = mixHex(spending ? colors.expense : colors.income, colors.surface, 0.6);
  const item = (sign: ReactNode, text: string) => (
    <View style={styles.legendItem}>
      {sign}
      <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 12 }}>{text}</Text>
    </View>
  );
  return (
    <View style={[styles.legend, { borderTopColor: colors.hairline }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {spending && item(
        <View style={styles.ramp}>{HEAT.slice(1).map((h) => <View key={h} style={[styles.rampStep, { backgroundColor: heatFill(colors, h) }]} />)}</View>,
        t('calendar.moreSpent'),
      )}
      {item(<EarnedBadge />, t('reports.earned'))}
      {item(
        <View style={styles.pile}>
          <View style={[styles.pileCard, styles.pileBack, { borderColor: pileEdge }]} />
          <View style={[styles.pileCard, { backgroundColor: colors.surface, borderColor: pileEdge }]} />
        </View>,
        t('calendar.several'),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, height: 60 },
  tileBox: { position: 'absolute', top: 8, bottom: 10, left: 5, right: 5 },
  tile: { flex: 1, borderRadius: TILE_RADIUS, alignItems: 'center', justifyContent: 'center' },
  edge: { position: 'absolute', top: 4, bottom: -3, left: 1, right: 1, borderRadius: TILE_RADIUS, borderWidth: 1 },
  future: { opacity: 0.45 },
  touch: { borderRadius: 16 },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, alignItems: 'center', justifyContent: 'center' },
  badgeEdge: { position: 'absolute', top: 3.5 },
  badgeGap: { position: 'absolute', top: 2 },
  // The 2 px ring in the card's colour cuts the badge out of the tile.
  corner: { position: 'absolute', top: -8, right: -8, padding: 2, borderRadius: BADGE },
  cornerSeveral: { top: -9, paddingBottom: 5.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8, rowGap: 6, marginHorizontal: 6, marginTop: 6, paddingHorizontal: 2, paddingTop: 12, borderTopWidth: 1 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  ramp: { flexDirection: 'row', width: 28, height: 10, borderRadius: 4, overflow: 'hidden' },
  rampStep: { flex: 1 },
  pile: { width: 20, height: 14 },
  pileCard: { position: 'absolute', top: 0, width: 20, height: 11, borderRadius: 4, borderWidth: 1 },
  pileBack: { top: 3 },
});
