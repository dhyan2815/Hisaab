import { damping, MOTION, motionDuration } from '../../src/ui/motion';

test('motion tokens', () => {
  expect(MOTION).toEqual({ fast: 120, base: 200, slow: 300, spring: { damping: 53, stiffness: 700, mass: 1 } });
});
test('spring is critically damped', () => {
  // With the spring's own mass: Reanimated assumes 4 when none is given, which halves the ratio.
  const { stiffness, mass } = MOTION.spring;
  expect(Math.round(damping(stiffness, 1, mass))).toBe(MOTION.spring.damping);
});
test('reduced motion zeroes durations', () => {
  expect(motionDuration(MOTION.base, false)).toBe(200);
  expect(motionDuration(MOTION.base, true)).toBe(0);
});
