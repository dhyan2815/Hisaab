/** A rendering stand-in for Reanimated: shared values are plain refs and every animation lands at once. */
export function reanimatedMock(opts: { reduce?: () => boolean; onTiming?: (to: number, cfg?: unknown) => void } = {}) {
  const { useRef } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: () => opts.reduce?.() ?? false,
    useSharedValue: (v: unknown) => useRef({ value: v }).current,
    useAnimatedStyle: (f: () => object) => f(),
    withTiming: (to: number, cfg?: unknown) => { opts.onTiming?.(to, cfg); return to; },
    withDelay: (_: number, v: unknown) => v,
    withSpring: (to: number) => to,
    cancelAnimation: () => {},
    interpolate: (v: number, [a, b]: number[], [x, y]: number[]) => x + ((Math.min(b, Math.max(a, v)) - a) / (b - a)) * (y - x),
    Extrapolation: { CLAMP: 'clamp' },
    Easing: { bezier: () => (t: number) => t },
  };
}
