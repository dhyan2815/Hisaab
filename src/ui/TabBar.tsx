import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { usePathname, type Tabs } from 'expo-router';
import { useEffect, useRef, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useAddSheet } from '../components/AddSheet';
import { istDateTime, toISTHourMinute } from '../lib/dates';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { addDate, BAR, barStore, LABEL, labelBox, labelScale, useBarSmall } from './barScroll';
import { BUTTON_NAV_HEIGHT } from './bottomInset';
import { depth } from './depth';
import { haptic } from './haptics';
import { useKeyboardInset } from './keyboard';
import { Glass } from './Glass';
import { EASE, MOTION, useMotion } from './motion';
import { TabPill } from './TabPill';
import { useBottomInset } from './useBottomInset';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TABS = [
  { name: 'index', icon: 'home-outline', label: 'tabs.home' },
  { name: 'calendar', icon: 'calendar-blank-outline', label: 'tabs.calendar' },
  { name: 'reports', icon: 'chart-donut', label: 'tabs.reports' },
  { name: 'settings', icon: 'cog-outline', label: 'tabs.settings' },
] as const;
type Tab = (typeof TABS)[number];

const ADD = { full: 52, small: 42, margin: 4 } as const;
const PAD = 7;
/** The tappable box around Add never gets smaller than this: Android clips touches to the parent, so a hitSlop would not help. */
const TOUCH = 48;

/** Which tab a sub-page belongs to, so its tab stays highlighted there. */
const ownerTab = (path: string) => (path.startsWith('/settings') ? 'settings' : path.startsWith('/day') ? 'calendar' : null);

/**
 * The floating tab bar (#102): four tabs with Add in the center, on every page. It lies over the page, so pages keep
 * `useTabBarSpace()` clear at the bottom, and it shrinks to icons while the page scrolls down (`useBarScroll`).
 */
export function TabBar({ state, emitter, navigateToTab }: BarProps) {
  const { t } = useTranslation();
  const { colors, dark } = useT();
  const { reduce } = useMotion();
  const { openAddSheet } = useAddSheet();
  const path = usePathname();
  const bottom = useBottomInset();
  const { width: screen } = useWindowDimensions();
  const typing = useKeyboardInset() > 0;
  // With reduce motion the bar simply stays full.
  const small = useBarSmall() && !reduce;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(small ? 1 : 0, { duration: MOTION.base, easing: EASE });
  }, [small, p]);
  useEffect(() => barStore.reset(), [path]);

  const full = Math.min(screen - BAR.side * 2, BAR.maxWidth);
  /** One tab's width in the full bar. */
  const tabWidth = (full - 2 * (PAD + StyleSheet.hairlineWidth) - ADD.full - 2 * ADD.margin) / TABS.length;
  const size = useAnimatedStyle(() => ({
    width: full + (BAR.smallWidth - full) * p.value,
    height: BAR.full + (BAR.small - BAR.full) * p.value,
  }), [full]);
  const touch = useAnimatedStyle(() => {
    const d = ADD.full + (TOUCH - ADD.full) * p.value;
    return { width: d, height: d };
  });
  const circle = useAnimatedStyle(() => {
    const d = ADD.full + (ADD.small - ADD.full) * p.value;
    return { width: d, height: d };
  });
  if (typing) return null;

  const focused = state.routes[state.index];
  const owner = ownerTab(path);
  const tab = (x: Tab) => {
    const route = state.routes.find((r) => r.name === x.name);
    if (!route) return null;
    return (
      <TabButton key={x.name} tab={x} label={t(x.label)} on={focused.name === x.name || owner === x.name} p={p} width={tabWidth}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (focused.key !== route.key && !e.defaultPrevented) navigateToTab(route.key);
        }} />
    );
  };
  const openAdd = () => {
    haptic('selection');
    // On a day's page: that date, with the current IST time.
    const date = addDate(path);
    openAddSheet(date ? { occurredAt: istDateTime(date, toISTHourMinute(new Date())) } : undefined);
  };
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: bottom + BAR.gap }]}>
      {/* The phone's own buttons need a solid ground; the gesture line doesn't. Search's totals reach down to it. */}
      {bottom >= BUTTON_NAV_HEIGHT && <View pointerEvents="none" style={[styles.ground, { height: bottom, backgroundColor: path.startsWith('/search') ? colors.surface : colors.background }]} />}
      <Animated.View accessibilityRole="tablist" style={[styles.bar, { borderColor: `${colors.ink}21`, boxShadow: `inset 0px 1px 0px rgba(255,255,255,0.12), ${depth(dark).float}` }, size]}>
        <Glass radius={RADIUS.chip} />
        {TABS.slice(0, 2).map(tab)}
        <Animated.View style={[styles.add, touch]}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('tabs.add')} onPress={openAdd}
            style={({ pressed }) => [styles.fill, pressed && styles.pressed]}>
            <Animated.View style={[styles.circle, { backgroundColor: colors.fab }, circle]}>
              <MaterialCommunityIcons name="plus" size={26} color={colors.onFab} />
            </Animated.View>
          </Pressable>
        </Animated.View>
        {TABS.slice(2).map(tab)}
      </Animated.View>
    </View>
  );
}

function TabButton({ tab, label, on, p, width, onPress }: { tab: Tab; label: string; on: boolean; p: SharedValue<number>; width: number; onPress: () => void }) {
  const { colors, font } = useT();
  // As on the pot bar: over glass the unchosen tabs are ink at 72%, not muted grey.
  const color = on ? colors.ink : `${colors.ink}B8`;
  const { fontScale } = useWindowDimensions();
  const box = labelBox(fontScale);
  const scale = labelScale(fontScale);
  // No adjustsFontSizeToFit: on Android it drops to 4 dp when the line doesn't fit (#114).
  // Only the clip shrinks with the bar. The text's own box keeps its full-bar size, so the text is never laid out again mid-scroll.
  const clip = useAnimatedStyle(() => ({ height: box * (1 - p.value), opacity: 1 - p.value }), [box]);
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={styles.tab}>
      <TabPill on={on} color={colors.primaryContainer}>
        <TabIcon tab={tab} on={on} color={on ? colors.onPrimaryContainer : color} />
      </TabPill>
      <Animated.View style={[styles.clip, clip]}>
        <View style={{ width, height: box }}>
          <Text numberOfLines={1} allowFontScaling={false} style={[styles.label, { fontSize: LABEL.font * scale, lineHeight: LABEL.line * scale, color, fontFamily: on ? font.bold : font.medium }]}>{label}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Moves once when its tab opens: Home lifts, Calendar tilts, the Reports donut and the Settings cog turn into place. */
function TabIcon({ tab, on, color }: { tab: Tab; on: boolean; color: string }) {
  const { reduce } = useMotion();
  const k = useSharedValue(1);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !reduce) {
      k.value = 0;
      k.value = withTiming(1, { duration: MOTION.slow, easing: EASE });
    }
    was.current = on;
  }, [on, reduce, k]);
  const { name } = tab;
  const anim = useAnimatedStyle(() => {
    const there = Math.sin(k.value * Math.PI); // out and back
    const left = 1 - k.value;
    return {
      transform: [
        { translateY: name === 'index' ? -4 * there : 0 },
        { rotate: `${name === 'calendar' ? -12 * there : name === 'reports' ? -180 * left : name === 'settings' ? -90 * left : 0}deg` },
      ],
    };
  }, [name]);
  return <Animated.View style={anim}><MaterialCommunityIcons name={tab.icon} size={22} color={color} /></Animated.View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, borderRadius: RADIUS.chip, borderWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  clip: { alignSelf: 'stretch', alignItems: 'center', overflow: 'hidden' },
  label: { marginTop: LABEL.gap, textAlign: 'center' },
  add: { marginHorizontal: ADD.margin },
  circle: { borderRadius: RADIUS.fab, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.92 }] },
});
