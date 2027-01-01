import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useT } from '../theme/theme';
import { depth } from '../ui/depth';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { FLOAT_TOP, useIsFloating, type Floating } from '../ui/useFloatingTabs';
import type { PotChoice } from './PotFilter';

const TABS = [{ pot: 'all' }, { pot: 'cash', icon: 'cash' }, { pot: 'online', icon: 'bank' }] as const;

/** All / Cash / Online (#19). Inline, a line slides under the chosen word; in the floating bar (`rule={false}`), a filled pill slides behind it. */
export function PotTabs({ value, onChange, rule = true, style }: {
  value: PotChoice; onChange: (p: PotChoice) => void; rule?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { reduce } = useMotion();
  const [width, setWidth] = useState(0);
  const index = TABS.findIndex((x) => x.pot === value);
  const at = useSharedValue(index);
  useEffect(() => {
    at.value = reduce ? index : withTiming(index, { duration: MOTION.slow, easing: EASE });
  }, [index, reduce, at]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value * width) / TABS.length }] }), [width]);
  return (
    <View
      accessibilityRole="radiogroup"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.row, rule && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline }, style]}
    >
      <Animated.View pointerEvents="none" style={[styles.marker, !rule && styles.markerFill, marker]}>
        <View style={rule ? [styles.line, { backgroundColor: colors.primary }] : [styles.pill, { backgroundColor: colors.primaryContainer }]} />
      </Animated.View>
      {TABS.map((x) => {
        const on = x.pot === value;
        // Over glass the unchosen words are ink at 72%, not muted grey, which fades into the rows behind.
        const color = rule ? (on ? colors.ink : colors.muted) : on ? colors.onPrimaryContainer : `${colors.ink}B8`;
        const label = t(`pots.${x.pot}`);
        return (
          <Pressable
            key={x.pot}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={label}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            onPress={() => {
              if (on) return;
              haptic('selection');
              onChange(x.pot);
            }}
          >
            {'icon' in x && <MaterialCommunityIcons name={x.icon} size={18} color={color} />}
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.4} style={[styles.label, { color, fontFamily: !rule && on ? font.bold : font.semibold }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The same tabs lifted onto a raised bar at the top of the page, shown once they scroll away (`tabs`). Render it after the list.
 * It lands exactly over the inline tabs, so they seem to lift off the page rather than be swapped.
 */
export function FloatingPotTabs({ tabs, value, onChange }: { tabs: Floating; value: PotChoice; onChange: (p: PotChoice) => void }) {
  const floating = useIsFloating(tabs);
  const { colors, dark } = useT();
  const { reduce } = useMotion();
  const seen = useSharedValue(0);
  const lift = useSharedValue(0);
  useEffect(() => {
    const to = Number(floating);
    seen.value = floating || reduce ? to : withTiming(0, { duration: MOTION.fast, easing: EASE });
    lift.value = reduce ? to : withTiming(to, { duration: MOTION.base, easing: EASE });
  }, [floating, reduce, seen, lift]);
  const wrap = useAnimatedStyle(() => ({ opacity: seen.value }));
  const raised = useAnimatedStyle(() => ({ opacity: lift.value }));
  // Android below 12 can't blur cheaply, and see-through without blur is unreadable: the bar is solid there.
  const solid = Platform.OS === 'android' && Number(Platform.Version) < 31;
  return (
    <Animated.View
      pointerEvents={floating ? 'box-none' : 'none'}
      accessibilityElementsHidden={!floating}
      importantForAccessibility={floating ? 'auto' : 'no-hide-descendants'}
      style={[styles.float, wrap]}
    >
      {/* Hides rows passing through the gap above the bar. */}
      <View pointerEvents="none" style={[styles.mask, { backgroundColor: colors.background }]} />
      <View style={styles.bar}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.raised, { borderColor: `${colors.ink}21`, boxShadow: `inset 0px 1px 0px rgba(255,255,255,0.12), ${depth(dark).float}` }, raised]}>
          <View style={[StyleSheet.absoluteFill, styles.clip]}>
            {!solid && (
              <BlurView blurTarget={tabs.target} blurMethod="dimezisBlurViewSdk31Plus" tint={dark ? 'dark' : 'light'}
                intensity={28} blurReductionFactor={2} style={[StyleSheet.absoluteFill, styles.clip]} />
            )}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: solid ? colors.glass : `${colors.glass}80` }]} />
          </View>
        </Animated.View>
        <PotTabs value={value} onChange={onChange} rule={false} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  tab: { flex: 1, height: 44, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pressed: { transform: [{ scale: 0.95 }] },
  label: { flexShrink: 1, fontSize: 14 },
  marker: { position: 'absolute', left: 0, bottom: 0, width: `${100 / TABS.length}%`, paddingHorizontal: '7%' },
  markerFill: { top: 4, bottom: 4, paddingHorizontal: 0 },
  line: { height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  pill: { flex: 1, borderRadius: 12 },
  clip: { borderRadius: 16, overflow: 'hidden' },
  float: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: FLOAT_TOP, paddingHorizontal: 14 },
  mask: { position: 'absolute', top: 0, left: 0, right: 0, height: FLOAT_TOP },
  bar: { paddingHorizontal: 6 },
  raised: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
});
