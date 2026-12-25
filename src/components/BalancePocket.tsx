import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { RADIUS, WALLET } from '../theme/tokens';
import { depth } from '../ui/depth';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { CUT, pocketPath, ROSETTE, STITCH } from '../ui/pocketShape';

/** Room above the pocket for its soft edge over the card behind. */
const EDGE = 10;
/** Home's side padding: a first guess at the width, so the pocket is there from the first frame. */
const SIDES = 40;

/**
 * The stitched wallet pocket behind Home's balance (#102), engraved like a banknote. With `cut`, its top corners are cut
 * so the card tucked behind it shows. When `balance` changes, a soft light crosses it once.
 */
export const BalancePocket = memo(function BalancePocket({ balance, cut, dark, ground, children }: {
  balance: number; cut: boolean; dark: boolean; ground: string; children: ReactNode;
}) {
  const { width: screen, fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(screen - SIDES);
  // Follows the system font size, like the cards above.
  const height = Math.max(80, 44 + 36 * fontScale);
  const edge = pocketPath(width, height, 0, cut);
  const soft = dark ? '#07080B' : '#101C8C';
  return (
    <View testID="pocket" style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* The shadow below. It starts under the cut, which it would otherwise fill in. */}
      <View style={[styles.shadow, { backgroundColor: ground, boxShadow: depth(dark).wallet }]} />
      <Svg style={styles.art} width={width} height={height + EDGE} viewBox={`0 ${-EDGE} ${width} ${height + EDGE}`} pointerEvents="none">
        <Defs>
          <SvgGradient id="pocket-ground" x1="1" y1="0" x2="0.35" y2="0.9">
            <Stop offset="0" stopColor={dark ? WALLET.glow.dark : WALLET.glow.light} />
            <Stop offset="1" stopColor={ground} />
          </SvgGradient>
          {/* The engraving fades in from the middle, away from the label. */}
          <SvgGradient id="pocket-ink" gradientUnits="userSpaceOnUse" x1={-114} y1="0" x2={12} y2="0">
            <Stop offset="0" stopColor={WALLET.cash[0]} stopOpacity={0} />
            <Stop offset="1" stopColor={WALLET.cash[0]} stopOpacity={0.2} />
          </SvgGradient>
          <ClipPath id="pocket-clip"><Path d={edge} /></ClipPath>
        </Defs>
        {[14, 8, 4].map((w) => <Path key={w} d={edge} fill="none" stroke={soft} strokeOpacity={0.07} strokeWidth={w} />)}
        <Path testID="pocket-edge" d={edge} fill="url(#pocket-ground)" />
        <G clipPath="url(#pocket-clip)">
          <G transform={`translate(${width - 46}, ${height / 2})`}>
            <Path d={ROSETTE} fill="none" stroke="url(#pocket-ink)" strokeWidth={0.8} />
          </G>
        </G>
        <Path d={pocketPath(width, height, STITCH, cut)} fill="none" stroke={WALLET.cash[0]} strokeOpacity={0.42} strokeWidth={1.3}
          strokeDasharray="6 4.5" strokeLinecap="round" />
      </Svg>
      <Light balance={balance} width={width} />
      {children}
    </View>
  );
});

/** Crosses the pocket once when the balance changes. */
function Light({ balance, width }: { balance: number; width: number }) {
  const { reduce } = useMotion();
  const p = useSharedValue(0);
  const was = useRef(balance);
  useEffect(() => {
    if (was.current === balance) return;
    was.current = balance;
    if (reduce) return;
    p.value = 0;
    p.value = withTiming(1, { duration: MOTION.slow, easing: EASE });
  }, [balance, reduce, p]);
  // Invisible at both ends, so it never shows over the cut corners.
  const beam = useAnimatedStyle(() => ({
    opacity: Math.sin(p.value * Math.PI),
    transform: [{ translateX: p.value * width - BEAM / 2 }, { skewX: '-18deg' }],
  }), [width]);
  return (
    <View pointerEvents="none" style={styles.clip}>
      <Animated.View style={[styles.beam, beam]}>
        <LinearGradient colors={['rgba(201,208,255,0)', 'rgba(201,208,255,0.28)', 'rgba(201,208,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const BEAM = 110;
const styles = StyleSheet.create({
  shadow: { position: 'absolute', top: CUT + 6, left: 0, right: 0, bottom: 0, borderBottomLeftRadius: RADIUS.card, borderBottomRightRadius: RADIUS.card },
  art: { position: 'absolute', top: -EDGE, left: 0 },
  clip: { ...StyleSheet.absoluteFill, borderRadius: RADIUS.card, overflow: 'hidden' },
  beam: { position: 'absolute', top: -10, bottom: -10, left: 0, width: BEAM },
});
