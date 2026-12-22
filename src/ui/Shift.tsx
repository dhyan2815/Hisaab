import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { EASE, GLIDE_PX, MOTION, RISE, ROW_RISE, useMotion } from './motion';

/** One change on a page: a new `id` replays the move, starting `x` / `y` px away. */
export type Move = { id: number; x: number; y: number };

/** What the page's content does next: slide the way a month was turned, or rise for a new tab or filter. */
export function useMove() {
  const [move, setMove] = useState<Move>({ id: 0, x: 0, y: 0 });
  const turn = useCallback((dir: 1 | -1) => setMove((m) => ({ id: m.id + 1, x: dir * GLIDE_PX, y: 0 })), []);
  const rise = useCallback(() => setMove((m) => ({ id: m.id + 1, x: 0, y: RISE.px })), []);
  return { move, turn, rise };
}

/** Content that slides and fades in each time `move` changes, never on first mount. `step` staggers rows. */
export function Shift({ move, step = 0, scale = 1, style, children }: {
  move: Move; step?: number; scale?: number; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const { reduce } = useMotion();
  const p = useSharedValue(1);
  const seen = useRef(move.id);
  useLayoutEffect(() => {
    if (seen.current === move.id) return;
    seen.current = move.id;
    if (reduce) return;
    p.value = 0;
    p.value = withDelay(Math.min(step, ROW_RISE.steps - 1) * ROW_RISE.stagger, withTiming(1, { duration: MOTION.base, easing: EASE }));
    return () => { cancelAnimation(p); p.value = 1; };
  }, [move.id, reduce, step, p]);
  const x = move.x * scale;
  const y = move.y * scale;
  const anim = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: (1 - p.value) * x }, { translateY: (1 - p.value) * y }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
