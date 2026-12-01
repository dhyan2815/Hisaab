import { act } from 'react';
import { createRoot } from 'test-renderer';
import { DayHeader } from '../../src/components/DayHeader';
import { MonthSummary } from '../../src/components/MonthSummary';
import '../../src/i18n';

jest.mock('react-native-paper', () => ({ Text: jest.requireActual('react-native').Text }));
jest.mock('../../src/theme/theme', () => ({
  useT: () => ({ colors: { muted: 'grey', ink: 'ink', expense: 'red', income: 'green', surface: 's', hairline: 'h' }, font: { bold: 'x', semibold: 'x', num: { bold: 'x' } } }),
}));

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const render = async (el: React.ReactElement) => {
  const root = createRoot();
  await act(async () => { root.render(el); });
  return all(root.container.toJSON() as Node);
};
const textOf = (n: Node) => (n.children ?? []).join('');
const colorOf = (n: Node) => Object.assign({}, ...[n.props.style].flat(2)).color;

test.each([
  [-1000, '₹1,000', 'red', 'minus ₹1,000'],
  [450, '₹450', 'green', undefined],
  [0, '₹0', 'grey', undefined],
])('day header net %p shows unsigned, coloured by direction', async (net, text, color, label) => {
  const amount = (await render(<DayHeader label="TODAY" net={net} />)).find((n) => n.type === 'Text' && textOf(n) !== 'TODAY')!;
  expect(textOf(amount)).toBe(text);
  expect(colorOf(amount)).toBe(color);
  expect(amount.props.accessibilityLabel).toBe(label);
});

test('negative month balance shows unsigned in red, spoken with minus', async () => {
  const nodes = await render(<MonthSummary money={{ inRupees: 100, outRupees: 3300 }} balance={-3200} />);
  const value = nodes.find((n) => n.type === 'Text' && textOf(n) === '₹3,200')!;
  expect(colorOf(value)).toBe('red');
  expect(nodes.some((n) => n.type === 'Text' && textOf(n).includes('−'))).toBe(false);
  expect(nodes.find((n) => n.props.accessibilityLabel === 'Balance minus ₹3,200')).toBeTruthy();
});
