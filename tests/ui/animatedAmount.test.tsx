import { act } from 'react';
import { createRoot } from 'test-renderer';
import { formatINR } from '../../src/lib/money';
import { AnimatedAmount } from '../../src/ui/AnimatedAmount';

jest.mock('react-native-paper', () => ({ Text: jest.requireActual('react-native').Text }));
jest.mock('../../src/theme/theme', () => ({
  useT: () => ({ colors: { ink: '#000', expense: 'red', income: 'green' }, font: { num: { semibold: 'x' } } }),
}));

const text = (root: ReturnType<typeof createRoot>) => JSON.stringify(root.container.toJSON());

test('the displayed amount follows every new value without a remount', async () => {
  const root = createRoot();
  await act(async () => { root.render(<AnimatedAmount rupees={5000} />); });
  expect(text(root)).toContain(formatINR(5000));

  await act(async () => { root.render(<AnimatedAmount rupees={4800} prefix="−" type="expense" />); });
  expect(text(root)).toContain('−' + formatINR(4800));
  expect(text(root)).not.toContain(formatINR(5000));
});

test('a tightly tracked amount keeps a gap after the rupee sign', async () => {
  const root = createRoot();
  await act(async () => { root.render(<AnimatedAmount rupees={-79132} style={{ letterSpacing: -1.8 }} />); });
  const out = text(root);
  expect(out).toMatch(/"letterSpacing":2\b[^[]*\["₹"\]/);
  expect(out).toContain('79,132');
  // Screen readers still get the whole amount, with its sign.
  expect(out).toContain('common.minus');
});
