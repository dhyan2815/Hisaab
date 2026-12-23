import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Category, Entry, PaymentMode } from '../db/schema';
import { presetName } from '../i18n';
import { formatISTTime } from '../lib/dates';
import { formatSignedINR } from '../lib/money';
import { useT } from '../theme/theme';
import { avatarColors } from '../ui/avatar';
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

/** An expanded group's member: a normal EntryRow, indented behind a 2 dp rail. */
export const MemberRow = memo(function MemberRow(props: {
  entry: Entry; category?: Category; mode?: PaymentMode; onPress?: (e: Entry) => void;
}) {
  const { colors } = useT();
  return (
    <View style={[styles.member, { borderLeftColor: colors.outline }]}>
      <EntryRow {...props} />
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
  member: { marginLeft: 38, borderLeftWidth: 2 },
});
