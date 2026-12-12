import { forGlide, pageTransition } from '../../src/ui/transitions';
import { MOTION } from '../../src/ui/motion';

const scene = () => forGlide({ current: { progress: { interpolate: (c: object) => c } } } as never).sceneStyle as any;

test('pages fade while drifting 30 px: from the right going forward, from the left going back', () => {
  expect(scene().opacity).toEqual({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] });
  expect(scene().transform[0].translateX).toEqual({ inputRange: [-1, 0, 1], outputRange: [-30, 0, 30] });
});

test('runs for MOTION.base', () => {
  const t = pageTransition(false) as any;
  expect(t.transitionSpec.config.duration).toBe(MOTION.base);
  expect(t.sceneStyleInterpolator).toBe(forGlide);
});

test('no animation with reduce motion', () => {
  expect(pageTransition(true)).toEqual({ animation: 'none' });
});
