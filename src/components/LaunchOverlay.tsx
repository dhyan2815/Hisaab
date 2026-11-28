import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { KhataMark } from '../ui/KhataMark';
import { MOTION, useMotion } from '../ui/motion';

/** Brand colours from the Khata logo; the launch screen is the same in light and dark. */
const INK = '#2B2A6E';
const MARK = 172; // dp, = imageWidth of expo-splash-screen in app.json, so the hand-off doesn't jump
const HOLD_MS = 600; // how long the finished wordmark stays before the app shows

/**
 * Plays once after the native splash hides: the mark sits exactly where the splash drew it, the
 * wordmark rises in, then the whole screen fades to the app. Skipped when reduce-motion is on.
 */
export function LaunchOverlay() {
  const { t } = useTranslation();
  const { reduce } = useMotion();
  const [done, setDone] = useState(reduce);
  const title = useSharedValue(0);
  const screen = useSharedValue(1);

  useEffect(() => {
    if (reduce) return;
    title.value = withDelay(MOTION.fast, withTiming(1, { duration: MOTION.base }));
    screen.value = withDelay(
      MOTION.fast + MOTION.base + HOLD_MS,
      withTiming(0, { duration: MOTION.slow }, (ok) => { if (ok) scheduleOnRN(setDone, true); }),
    );
  }, [reduce, title, screen]);

  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: title.value,
    transform: [{ translateY: (1 - title.value) * 10 }],
  }));

  if (done) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.screen, screenStyle]} pointerEvents="none">
      <KhataMark size={MARK} />
      <Animated.View style={[styles.title, titleStyle]}>
        {/* Brand wordmark: shown in both scripts in every language, so not translated. */}
        <Text style={styles.word}>Hisaab</Text>
        <Text style={styles.wordGu}>હિસાબ</Text>
      </Animated.View>
      <Animated.Text style={[styles.tagline, titleStyle]}>{t('launch.tagline')}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: INK, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  title: { position: 'absolute', top: '50%', marginTop: MARK / 2 + 22, alignItems: 'center' },
  word: { fontFamily: 'BalooBhai2_800ExtraBold', fontSize: 48, lineHeight: 54, color: '#FFF7EA' },
  wordGu: { fontFamily: 'BalooBhai2_600SemiBold', fontSize: 20, lineHeight: 28, color: '#F6B73C' },
  tagline: { position: 'absolute', bottom: 56, fontSize: 13, letterSpacing: 0.8, color: '#B9B6E6' },
});
