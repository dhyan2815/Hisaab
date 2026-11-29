// Reanimated's own jest mock boots the native module and fails under jest-expo; tests here are
// pure logic, so a minimal stub of what our modules import at load time is enough.
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  useReducedMotion: () => false,
  Easing: { bezier: () => (t: number) => t },
}));
