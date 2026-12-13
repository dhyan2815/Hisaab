import { act } from 'react';
import { Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { createRoot } from 'test-renderer';
import { useThemeFade } from '../../src/ui/themeFade';

let mockImage: { onLoad: () => void } | null = null;
let mockReduce = false;
const mockTiming = jest.fn((v: number) => v);

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { Image: (p: { onLoad: () => void }) => { mockImage = p; return null; } },
  useReducedMotion: () => mockReduce,
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: (f: () => object) => f(),
  withTiming: (v: number) => mockTiming(v),
  Easing: { bezier: () => (t: number) => t },
}));

const light = { dark: false };
const dark = { dark: true };

function Screen({ theme }: { theme: { dark: boolean } }) {
  const { shown, overlay } = useThemeFade(theme);
  if (!overlay) mockImage = null;
  return <View><Text>{shown.dark ? 'dark' : 'light'}</Text>{overlay}</View>;
}

const root = () => createRoot();
const text = (r: ReturnType<typeof createRoot>) => JSON.stringify(r.container.toJSON());
const render = (r: ReturnType<typeof createRoot>, theme: { dark: boolean }) => act(async () => { r.render(<Screen theme={theme} />); });

beforeEach(() => { mockImage = null; mockReduce = false; mockTiming.mockClear(); jest.mocked(captureRef).mockReset().mockResolvedValue('file://old.png'); });

test('keeps the old theme until its snapshot covers the screen, then swaps and drops the snapshot', async () => {
  jest.useFakeTimers();
  const r = root();
  await render(r, light);
  await render(r, dark);
  expect(text(r)).toContain('light');
  expect(mockImage).not.toBeNull();

  await act(async () => { mockImage!.onLoad(); });
  expect(text(r)).toContain('dark');
  // The fade waits for the new theme to be on screen, or it plays out during the re-render.
  expect(mockTiming).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(50); });
  expect(mockTiming).toHaveBeenCalledWith(0);

  await act(async () => { jest.runAllTimers(); });
  expect(mockImage).toBeNull();
  jest.useRealTimers();
});

test('switches at once with reduce motion', async () => {
  mockReduce = true;
  const r = root();
  await render(r, light);
  await render(r, dark);
  expect(text(r)).toContain('dark');
  expect(captureRef).not.toHaveBeenCalled();
});

test('switches anyway if the snapshot fails', async () => {
  jest.mocked(captureRef).mockRejectedValue(new Error('no'));
  const r = root();
  await render(r, light);
  await render(r, dark);
  expect(text(r)).toContain('dark');
});

test('captures a JPEG: encoding a full-screen PNG stalls the switch', async () => {
  const r = root();
  await render(r, light);
  await render(r, dark);
  expect(captureRef).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ format: 'jpg' }));
});
