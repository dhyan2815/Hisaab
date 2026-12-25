import { memo, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { EntryType } from '../db/schema';
import { flowShare } from '../domain/balance';
import { netParts } from '../domain/home';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';
import { AnimatedAmount } from '../ui/AnimatedAmount';
import { FitText } from '../ui/FitText';
import { FlowBar } from '../ui/FlowBar';
import { haptic } from '../ui/haptics';
import { Shift, useMove } from '../ui/Shift';

/**
 * Home's totals: the caption and the net on one line (no sign: red or green says which way), one bar of money in against money out, then In and
 * Out. In and Out are toggles that narrow the list to their type; while one is on, the other fades.
 */
export const TodayFlow = memo(function TodayFlow({ caption, inRupees, outRupees, selected, onToggle }: {
  caption: string; inRupees: number; outRupees: number; selected: EntryType | null; onToggle: (t: EntryType) => void;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { move, rise } = useMove();
  const first = useRef(true);
  // A layout effect, so new amounts never paint in full before they fade in.
  useLayoutEffect(() => {
    if (first.current) first.current = false;
    else rise();
  }, [inRupees, outRupees, rise]);
  const net = netParts(inRupees - outRupees);
  const netText = formatINR(net.rupees);
  const side = (type: EntryType, label: string, rupees: number) => {
    const amount = formatINR(rupees);
    const color = !rupees ? colors.muted : type === 'income' ? colors.income : colors.expense;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: selected === type }}
        accessibilityLabel={`${caption}, ${label}, ${amount}`}
        onPress={() => { haptic('selection'); onToggle(type); }}
        style={({ pressed }) => [styles.side, selected && selected !== type && styles.faded, pressed && styles.pressed]}
      >
        <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{label}</Text>
        <Shift move={move} scale={0.5} style={styles.shrink}>
          <FitText style={[styles.num, { color, fontFamily: font.num.semibold }]}>{amount}</FitText>
        </Shift>
      </Pressable>
    );
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.head} accessible accessibilityLabel={`${caption}, ${t('home.net')}, ${net.prefix === '−' ? t('common.minus', { amount: netText }) : netText}`}>
        <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 15 }}>{caption}</Text>
        <Shift move={move} scale={0.5} style={styles.net}>
          <AnimatedAmount rupees={net.rupees} type={net.type} style={net.type ? styles.netText : { ...styles.netText, color: colors.muted }} />
        </Shift>
      </View>
      <FlowBar share={flowShare(inRupees, outRupees)} only={selected} />
      <View style={styles.sides}>
        {side('income', t('home.in'), inRupees)}
        {side('expense', t('home.out'), outRupees)}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 2, paddingTop: 2 },
  // A long caption (the filtered one) sends the net to its own line instead of squeezing it.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, marginBottom: 8 },
  net: { marginLeft: 'auto', flexShrink: 1 },
  netText: { fontSize: 22, lineHeight: 28, letterSpacing: 0 },
  sides: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, marginHorizontal: -6, marginTop: 2 },
  side: { flexShrink: 1, minHeight: 44, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  faded: { opacity: 0.55 },
  pressed: { transform: [{ scale: 0.95 }] },
  shrink: { flexShrink: 1 },
  num: { fontSize: 15, fontVariant: ['tabular-nums'] },
});
