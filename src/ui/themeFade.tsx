import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, type View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import { EASE, MOTION, useMotion } from './motion';

/**
 * Cross-fades light ↔ dark. The old theme stays on screen while it is photographed; the photo then covers the
 * app, the new theme renders underneath, and only once it is on screen does the photo fade away. Wrap the app in a View given `ref`, draw
 * with `shown`, and render `overlay` above that View.
 */
export function useThemeFade<T extends { dark: boolean }>(theme: T) {
  const { reduce } = useMotion();
  const instant = reduce || Platform.OS === 'web';
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [held, setHeld] = useState(theme);
  const [uri, setUri] = useState<string | null>(null);
  const latest = useRef(theme);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const opacity = useSharedValue(1);
  const flipping = !instant && theme.dark !== held.dark;

  useEffect(() => {
    latest.current = theme;
    if (!flipping && held !== theme) setHeld(theme);
  }, [theme, flipping, held]);

  useEffect(() => {
    if (!flipping) return;
    let stale = false;
    // JPEG: encoding a full-screen PNG takes long enough to feel like a stall.
    captureRef(ref, { format: 'jpg', quality: 1, result: 'tmpfile' }).then(
      (shot) => {
        if (stale) return;
        clearTimeout(timer.current); // an earlier fade must not remove this new photo
        opacity.value = 1;
        setUri(shot);
      },
      (e) => {
        console.warn('theme fade: snapshot failed, switching without it', e);
        if (!stale) setHeld(latest.current);
      },
    );
    return () => { stale = true; };
  }, [flipping, opacity]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Runs once the new theme is committed under the photo. Two frames let it draw before the fade starts;
  // starting with the swap would spend the whole fade on the re-render, so it would look like a snap.
  useEffect(() => {
    if (!uri || flipping) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        opacity.value = withTiming(0, { duration: MOTION.slow, easing: EASE });
        timer.current = setTimeout(() => setUri(null), MOTION.slow);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [uri, flipping, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const overlay = uri && (
    <Animated.Image
      key={uri}
      source={{ uri }}
      fadeDuration={0}
      resizeMethod="scale"
      onLoad={() => setHeld(latest.current)}
      onError={() => { setHeld(latest.current); setUri(null); }}
      style={[StyleSheet.absoluteFill, styles.top, fade]}
    />
  );

  return { ref, shown: flipping ? held : theme, overlay };
}

const styles = StyleSheet.create({ top: { pointerEvents: 'none' } });
