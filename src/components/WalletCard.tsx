import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text as RNText, useWindowDimensions, View } from 'react-native';
import { Text, ThemeProvider } from 'react-native-paper';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { PotBalances } from '../domain/balance';
import type { Pot } from '../domain/pots';
import { formatINR } from '../lib/money';
import { heroTheme, useT } from '../theme/theme';
import { RADIUS, WALLET } from '../theme/tokens';
import { AnimatedAmount, SIGN_GAP } from '../ui/AnimatedAmount';
import { depth } from '../ui/depth';
import { FitText } from '../ui/FitText';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { usePressScale } from '../ui/usePressScale';
import { TrendLine } from './charts/TrendLine';

/** How far each layer tucks under the next one. */
const OVERLAP = 20;
const ICON = { cash: 'cash', online: 'bank' } as const;

/** A balance can go below zero (more spent than recorded): show it with a minus sign. */
const signed = (p: number) => (p < 0 ? '−' : '') + formatINR(Math.abs(p));

/**
 * Home's balance: Cash and Online as two cards tucked into the pocket that shows the total, on a line of its own like
 * theirs, with the last 30 days (`trend`, oldest first) drawn below it. Tapping a card slides
 * it up to show its all-time In and Out. Each card opens on its own and touches nothing else on the page: the
 * All / Cash / Online tabs are separate. `pots` null (tracking off) shows the pocket alone.
 */
export function WalletCard({ balance, trend, pots }: { balance: number; trend: number[]; pots: PotBalances | null }) {
  const { t } = useTranslation();
  const theme = useT();
  const { dark, font } = theme;
  const hero = useMemo(() => heroTheme(theme), [theme]);
  const [open, setOpen] = useState<Record<Pot, boolean>>({ cash: false, online: false });
  // Stable, so opening one card doesn't re-render the other (PotCard is memoized).
  const toggle = useCallback((p: Pot) => { haptic('selection'); setOpen((o) => ({ ...o, [p]: !o[p] })); }, []);
  const shadow = depth(dark);
  return (
    <View>
      {pots && (['online', 'cash'] as const).map((p, i) => (
        <PotCard key={p} pot={p} tucked={i > 0} open={open[p]} onToggle={toggle} balance={pots[p]} inRupees={pots.in[p]} outRupees={pots.out[p]} />
      ))}
      <ThemeProvider theme={hero}>
        <View style={[styles.pocket, pots && styles.tucked, { boxShadow: pots ? `${shadow.layer}, ${shadow.wallet}` : shadow.wallet }]}>
          <View style={styles.pocketIn}>
            <LinearGradient colors={[dark ? WALLET.glow.dark : WALLET.glow.light, hero.colors.ground]} start={{ x: 1, y: 0 }} end={{ x: 0.35, y: 0.9 }} style={StyleSheet.absoluteFill} />
            <View style={styles.totalLine}>
              {/* Same size and gap as the cards' icons, so the three names line up. */}
              <MaterialCommunityIcons name="wallet" size={19} color={hero.colors.ink} />
              <Text style={[styles.totalName, { color: hero.colors.ink, fontFamily: font.semibold }]}>{t('home.balance')}</Text>
              <View style={[styles.amountBox, styles.totalBox]}>
                {/* Overdrawn: soft red with a minus, matching the cards above. */}
                <AnimatedAmount rupees={balance} prefix={balance < 0 ? '−' : ''} style={styles.total} />
              </View>
            </View>
            <TrendLine values={trend} negative={balance < 0} />
          </View>
        </View>
      </ThemeProvider>
    </View>
  );
}

const PotCard = memo(function PotCard({ pot, tucked, open, onToggle, balance, inRupees, outRupees }: {
  pot: Pot; tucked: boolean; open: boolean; onToggle: (p: Pot) => void; balance: number; inRupees: number; outRupees: number;
}) {
  const { t } = useTranslation();
  const { font, dark } = useT();
  const { reduce } = useMotion();
  const { fontScale } = useWindowDimensions();
  const press = usePressScale();
  // Heights follow the system font size, so a bigger font never pushes the strip under the next layer.
  const head = 14 + 32 * fontScale;
  const rest = head + OVERLAP;
  const up = 50 + 58 * fontScale;
  const p = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    p.value = reduce ? Number(open) : withTiming(Number(open), { duration: MOTION.slow, easing: EASE });
  }, [open, reduce, p]);
  const height = useAnimatedStyle(() => ({ height: rest + (up - rest) * p.value }), [rest, up]);
  const strip = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.2, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: (1 - p.value) * -6 }],
  }));
  const label = t(`pots.${pot}`);
  const flow = (name: string, rupees: number, color: string) => (
    <View style={styles.half}>
      <Text style={[styles.halfName, { fontFamily: font.medium }]}>{name}</Text>
      <FitText style={[styles.halfAmount, { color: rupees ? color : WALLET.zero, fontFamily: font.num.semibold }]}>{formatINR(rupees)}</FitText>
    </View>
  );
  const edge = 'inset 0 1px 0 rgba(255,255,255,0.4)';
  return (
    <Animated.View style={[styles.card, tucked && styles.tucked, { boxShadow: tucked ? `${edge}, ${depth(dark).layer}` : edge }, height, press.style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${label}, ${t('home.in')} ${formatINR(inRupees)}, ${t('home.out')} ${formatINR(outRupees)}, ${t('home.balance')} ${signed(balance)}`}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={() => onToggle(pot)}
        style={styles.cardIn}
      >
        <LinearGradient colors={WALLET[pot]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.2 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.line, { height: head }]}>
          <MaterialCommunityIcons name={ICON[pot]} size={19} color={WALLET.ink} />
          <Text style={[styles.name, { fontFamily: font.semibold }]}>{label}</Text>
          <View style={styles.amountBox}>
            {/* Green and red are faint straight on the card, so the amount sits on the strip's light ground. */}
            <View style={styles.chip}>
              <FitText style={[styles.amount, { color: balance < 0 ? WALLET.expense : balance > 0 ? WALLET.income : WALLET.ink, fontFamily: font.num.semibold }]}>
                  {/* Plain RN Text, so the sign keeps the amount's colour and font. */}
                {balance !== 0 && <RNText style={styles.sign}>{balance > 0 ? '+' : '−'}</RNText>}
                  {formatINR(Math.abs(balance))}
                </FitText>
            </View>
          </View>
        </View>
        <Animated.View style={[styles.strip, strip]}>
          {flow(t('home.in'), inRupees, WALLET.income)}
          <View style={styles.rule} />
          {flow(t('home.out'), outRupees, WALLET.expense)}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.card },
  tucked: { marginTop: -OVERLAP },
  cardIn: { flex: 1, borderRadius: RADIUS.card, overflow: 'hidden', paddingHorizontal: 20 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 0, color: WALLET.ink, fontSize: 14 },
  amountBox: { flex: 1, alignItems: 'flex-end' },
  chip: { maxWidth: '100%', backgroundColor: WALLET.strip, borderRadius: RADIUS.chip, paddingHorizontal: 10, paddingVertical: 1 },
  amount: { fontSize: 16, letterSpacing: -0.2, fontVariant: ['tabular-nums'] },
  // A clear gap, so + and − don't touch the ₹. AnimatedAmount uses the same on the total.
  sign: { letterSpacing: SIGN_GAP },
  strip: { flexDirection: 'row', backgroundColor: WALLET.strip, borderRadius: 12, boxShadow: '0 1px 2px rgba(10,13,46,0.08), 0 3px 8px rgba(10,13,46,0.12)' },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, paddingHorizontal: 10, paddingVertical: 6 },
  halfName: { color: WALLET.ink, opacity: 0.78, fontSize: 13 },
  halfAmount: { flexShrink: 1, fontSize: 14, fontVariant: ['tabular-nums'] },
  rule: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(10,13,46,0.2)' },
  pocket: { borderRadius: RADIUS.card },
  pocketIn: { minHeight: 106, borderRadius: RADIUS.card, overflow: 'hidden' },
  // 54 + the line's 52 = the card's 106 dp; a bigger system font grows this row and moves the line down.
  totalLine: { minHeight: 54, paddingTop: 4, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  totalBox: { marginLeft: 8 },
  totalName: { flexShrink: 0, fontSize: 16 },
  total: { fontSize: 28, lineHeight: 36, letterSpacing: -0.8 },
});
