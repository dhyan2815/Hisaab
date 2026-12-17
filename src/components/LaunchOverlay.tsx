import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { FONTS, PALETTE } from '../theme/tokens';
import { KhataMark } from '../ui/KhataMark';
import { EASE, MOTION, useMotion } from '../ui/motion';

const MARK = 124; // dp, = imageWidth of expo-splash-screen in app.json, so the hand-off doesn't jump
const RING = 184;
const HOLD_MS = 600; // how long the finished wordmark stays before the app shows

/**
 * S01. Follows the system scheme, like the native splash it takes over from (app.json light/dark).
 * Plays once after the native splash hides: the mark sits exactly where the splash drew it, the
 * wordmark rises in, then the whole screen fades to the app. Skipped when reduce-motion is on.
 */
export function LaunchOverlay() {
  const { t } = useTranslation();
  const { reduce } = useMotion();
  const dark = useColorScheme() === 'dark';
  const p = dark ? PALETTE.dark : PALETTE.light;
  const [done, setDone] = useState(reduce);
  const title = useSharedValue(0);
  const screen = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    title.value = withDelay(MOTION.fast, withTiming(1, { duration: MOTION.base, easing: EASE }));
    screen.value = withDelay(
      MOTION.fast + MOTION.base + HOLD_MS,
      withTiming(0, { duration: MOTION.slow, easing: EASE }, (ok) => { if (ok) scheduleOnRN(setDone, true); }),
    );
  }, [reduce, title, screen]);

  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: title.value,
    transform: [{ translateY: (1 - title.value) * 10 }],
  }));

  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: p.ground }, screenStyle]} pointerEvents="none">
      {/* Mounted last, so it wins over the app's until the overlay is gone. */}
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={[styles.ring, { borderColor: p.outline }]}>
        <View style={[styles.halo, { borderColor: p.primary }]} />
        <KhataMark size={MARK} />
      </View>
      <Animated.View style={[styles.title, titleStyle]}>
        {/* Brand wordmark: shown in both scripts in every language, so not translated. */}
        <Text style={[styles.word, { color: p.ink }]}>Hisaab</Text>
        <Text style={[styles.wordGu, { color: p.muted }]}>હિસાબ</Text>
      </Animated.View>
      <Animated.Text style={[styles.tagline, { color: p.muted }, titleStyle]}>{t('launch.tagline')}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  ring: { width: RING, height: RING, borderRadius: RING / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: RING + 52, height: RING + 52, borderRadius: (RING + 52) / 2, borderWidth: 26, opacity: 0.06 },
  title: { position: 'absolute', top: '50%', marginTop: RING / 2 + 34, alignItems: 'center' },
  word: { fontFamily: FONTS.en.semibold, fontSize: 42, lineHeight: 48, letterSpacing: -1.2 },
  wordGu: { fontFamily: FONTS.gu.medium, fontSize: 18, lineHeight: 26, marginTop: 4 },
  tagline: { position: 'absolute', bottom: 56, fontFamily: FONTS.en.medium, fontSize: 12, letterSpacing: 2.2, textTransform: 'uppercase' },
});
