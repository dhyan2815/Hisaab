import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Category, Entry, PaymentMode } from '../db/schema';
import { presetName } from '../i18n';
import { formatISTTime } from '../lib/dates';
import { formatSignedINR } from '../lib/money';
import { useT, type AppTheme } from '../theme/theme';
import { avatarColors, mixHex } from '../ui/avatar';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { usePressScale } from '../ui/usePressScale';
import { EntryRow } from './EntryRow';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Expanded group keys for one screen (reset on leave) and a stable toggle. */
export function useExpanded(): [ReadonlySet<string>, (key: string) => void] {
  const [set, setSet] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback((key: string) => setSet((s) => {
    const n = new Set(s);
    if (!n.delete(key)) n.add(key);
    return n;
  }), []);
  return [set, toggle];
}

/** Connector line: a step stronger than the outline, so the thin curves stay visible. */
const lineColor = (c: AppTheme['colors']) => mixHex(c.muted, c.outline, 0.25);

/** Same-day, same-category accordion header: avatar + count badge, category name, subtotal, chevron. */
export const GroupRow = memo(function GroupRow({ groupKey, type, entries, totalRupees, category, expanded, onToggle }: {
  groupKey: string; type: Entry['type']; entries: Entry[]; totalRupees: number; category?: Category;
  expanded: boolean; onToggle: (key: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const { duration } = useMotion();
  const press = usePressScale();
  const av = avatarColors(category?.color ?? colors.muted, dark);
  const name = category ? presetName('category', category) : '—';
  const count = entries.length;
  const amount = formatSignedINR(totalRupees, type);
  const sub = entries.map((e) => e.note || formatISTTime(new Date(e.occurredAt))).join(', ');

  const turn = useSharedValue(expanded ? 180 : 0);
  useEffect(() => { turn.value = withTiming(expanded ? 180 : 0, { duration: duration(MOTION.base), easing: EASE }); }, [expanded, turn, duration]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  return (
    <TouchableRipple
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={t('home.groupA11y', { name, count, amount, state: t(expanded ? 'home.expanded' : 'home.collapsed') })}
      onPress={() => { haptic('selection'); onToggle(groupKey); }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.row, { borderBottomColor: colors.hairline }]}
    >
      <Animated.View style={[styles.inner, press.style]}>
        {/* Before the avatar, so the count badge stays on top of it. */}
        {expanded && (
          <Animated.View pointerEvents="none" entering={FadeIn.duration(duration(MOTION.base))}
            style={[styles.stub, { backgroundColor: lineColor(colors) }]} />
        )}
        <View style={[styles.avatar, { backgroundColor: av.bg }]}>
          <MaterialCommunityIcons name={(category?.icon ?? 'help') as Icon} size={20} color={av.fg} />
          <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
            <Text style={[styles.badgeText, { color: colors.onPrimary, fontFamily: font.num.bold }]}>{count}</Text>
          </View>
        </View>
        <View style={styles.mid}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{name}</Text>
          <Text numberOfLines={1} style={[styles.sub, { color: colors.muted, fontFamily: font.regular }]}>{sub}</Text>
        </View>
        <Text style={[styles.amount, { color: type === 'expense' ? colors.expense : colors.income, fontFamily: font.num.semibold }]}>{amount}</Text>
        <Animated.View style={chevron}>
          <MaterialCommunityIcons name="chevron-down" size={20} color={colors.muted} />
        </Animated.View>
      </Animated.View>
    </TouchableRipple>
  );
});

/**
 * An expanded group's member: a normal EntryRow, indented, with its piece of the git-graph connector (#111).
 * A branch curves from the line into the entry's icon; the line runs on to the next row unless this is the `last`.
 */
export const MemberRow = memo(function MemberRow({ last, ...props }: {
  entry: Entry; last: boolean; category?: Category; mode?: PaymentMode; onPress?: (e: Entry) => void;
}) {
  const { colors } = useT();
  const line = lineColor(colors);
  return (
    <View style={styles.member}>
      <EntryRow {...props} />
      {/* After the row, so the line covers the divider. */}
      <View pointerEvents="none" style={[styles.branch, { borderColor: line }]} />
      {!last && <View pointerEvents="none" style={[styles.trunk, { backgroundColor: line }]} />}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -5, bottom: -5, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  // Fixed line box + no Android font padding, so the digit fits the 16px inner height uncropped.
  badgeText: { fontSize: 11, lineHeight: 14, includeFontPadding: false, textAlign: 'center', textAlignVertical: 'center' },
  mid: { flex: 1, gap: 2 },
  title: { fontSize: 16, lineHeight: 20 },
  sub: { fontSize: 13, lineHeight: 17 },
  amount: { fontSize: 16, fontVariant: ['tabular-nums'] },
  member: { paddingLeft: 40 },
  // The line is 2 dp wide, centered under the group's icon (40 dp from the edge). Each row draws its own piece, placed
  // from the row's real height, and reaches 1 dp into the next row so rounding can't leave a gap.
  // `stub` sits inside the row's padding: 20 at the side, 11 below.
  stub: { position: 'absolute', left: 19, width: 2, top: '50%', marginTop: 20, bottom: -12 - StyleSheet.hairlineWidth },
  trunk: { position: 'absolute', left: 39, width: 2, top: 0, bottom: -1 },
  // Ends at the icon's left edge (60 dp), on its middle.
  branch: { position: 'absolute', left: 39, width: 21, top: 0, bottom: '50%', marginBottom: -1, borderLeftWidth: 2, borderBottomWidth: 2, borderBottomLeftRadius: 14 },
});
