import { act } from 'react';
import { createRoot } from 'test-renderer';
import { FlowBar } from '../../src/ui/FlowBar';
import { MOTION } from '../../src/ui/motion';

let mockReduce = false;
const mockTiming = jest.fn((v: number, _cfg?: unknown) => v);

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: () => mockReduce,
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (f: () => object) => f(),
    withTiming: (v: number, cfg: { duration: number }) => mockTiming(v, cfg),
    cancelAnimation: () => {},
    Easing: { bezier: () => (t: number) => t },
  };
});
jest.mock('../../src/theme/theme', () => ({
  useT: () => ({ colors: { expense: 'red', income: 'green', ground: 'black' } }),
}));

const json = (r: ReturnType<typeof createRoot>) => JSON.stringify(r.container.toJSON());

beforeEach(() => { mockReduce = false; mockTiming.mockClear(); });

test('grows to the share over MOTION.slow and is hidden from screen readers', async () => {
  const r = createRoot();
  await act(async () => { r.render(<FlowBar share={58} />); });
  expect(mockTiming).toHaveBeenCalledWith(58, expect.objectContaining({ duration: MOTION.slow }));
  expect(json(r)).toContain('no-hide-descendants');
});

test('follows a new share', async () => {
  const r = createRoot();
  await act(async () => { r.render(<FlowBar share={40} />); });
  await act(async () => { r.render(<FlowBar share={70} />); });
  expect(mockTiming).toHaveBeenLastCalledWith(70, expect.anything());
});

test('reduce motion: shows the final width at once, with no tween', async () => {
  mockReduce = true;
  const r = createRoot();
  await act(async () => { r.render(<FlowBar share={58} />); });
  expect(mockTiming).not.toHaveBeenCalled();
  expect(json(r)).toContain('58%');
});
