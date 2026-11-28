import { MOTION, motionDuration } from '../../src/ui/motion';

test('motion tokens', () => {
  expect(MOTION).toEqual({ fast: 150, base: 220, slow: 300, spring: { damping: 20, stiffness: 220 } });
});
test('reduced motion zeroes durations', () => {
  expect(motionDuration(MOTION.base, false)).toBe(220);
  expect(motionDuration(MOTION.base, true)).toBe(0);
});
