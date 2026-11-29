import { damping, MOTION, motionDuration } from '../../src/ui/motion';

test('motion tokens', () => {
  expect(MOTION).toEqual({ fast: 120, base: 200, slow: 300, spring: { damping: 53, stiffness: 700 } });
});
test('spring is critically damped', () => {
  expect(Math.round(damping(MOTION.spring.stiffness, 1))).toBe(MOTION.spring.damping);
});
test('reduced motion zeroes durations', () => {
  expect(motionDuration(MOTION.base, false)).toBe(200);
  expect(motionDuration(MOTION.base, true)).toBe(0);
});
