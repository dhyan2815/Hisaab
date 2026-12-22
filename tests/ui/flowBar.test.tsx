import { act } from 'react';
import { createRoot } from 'test-renderer';
import { FlowBar } from '../../src/ui/FlowBar';
import { MOTION } from '../../src/ui/motion';

let mockReduce = false;
const mockTiming = jest.fn();
jest.mock('react-native-reanimated', () => jest.requireActual('../reanimatedMock').reanimatedMock({ reduce: () => mockReduce, onTiming: (to: number, cfg: unknown) => mockTiming(to, cfg) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
jest.mock('../../src/theme/theme', () => ({ useT: () => ({ dark: false, colors: { container2: 'grey' } }) }));

const render = async (el: React.ReactElement) => {
  const r = createRoot();
  await act(async () => { r.render(el); });
  return r;
};
const json = (r: ReturnType<typeof createRoot>) => JSON.stringify(r.container.toJSON());

beforeEach(() => { mockReduce = false; mockTiming.mockClear(); });

test('grows to the share over MOTION.slow, follows a new one, and is hidden from screen readers', async () => {
  const r = await render(<FlowBar share={58} />);
  expect(mockTiming).toHaveBeenCalledWith(58, expect.objectContaining({ duration: MOTION.slow }));
  expect(json(r)).toContain('no-hide-descendants');
  await act(async () => { r.render(<FlowBar share={70} />); });
  expect(mockTiming).toHaveBeenCalledWith(70, expect.anything());
});

test('nothing moved: only the grey track, no green or red', async () => {
  const out = json(await render(<FlowBar share={null} />));
  expect(out).toContain('grey');
  expect(out).not.toContain('flexGrow');
});

test('reduce motion: shows the final width at once, with no tween', async () => {
  mockReduce = true;
  const out = json(await render(<FlowBar share={58} />));
  expect(mockTiming).not.toHaveBeenCalled();
  expect(out).toContain('"flexGrow":58');
  expect(out).toContain('"flexGrow":42');
});
