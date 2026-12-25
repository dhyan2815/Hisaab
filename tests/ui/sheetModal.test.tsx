import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { act, createRef } from 'react';
import { BackHandler } from 'react-native';
import { createRoot } from 'test-renderer';
import { SheetModal } from '../../src/ui/SheetModal';
import { useBackHandler } from '../../src/ui/useBackHandler';

type Sheet = { onAnimate: (from: number, to: number) => void; onChange: (i: number) => void; onDismiss: () => void; dismiss: jest.Mock };
const mockSheets: Record<string, Sheet> = {};
jest.mock('@gorhom/bottom-sheet', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react');
  return {
    BottomSheetModal: forwardRef(function Stub(props: Sheet & { name: string }, ref: unknown) {
      const dismiss = mockSheets[props.name]?.dismiss ?? jest.fn();
      mockSheets[props.name] = { ...props, dismiss };
      useImperativeHandle(ref, () => ({ dismiss }));
      return null;
    }),
  };
});

// Android runs the newest listener first and stops at the first that returns true.
let listeners: (() => boolean)[] = [];
const back = () => [...listeners].reverse().some((l) => l());
beforeEach(() => {
  listeners = [];
  for (const k of Object.keys(mockSheets)) delete mockSheets[k];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, l) => {
    const run = l as () => boolean;
    listeners.push(run);
    return { remove: () => { listeners = listeners.filter((x) => x !== run); } };
  });
});

const render = async (ui: React.ReactElement) => {
  const root = createRoot();
  await act(async () => { root.render(ui); });
  return root;
};
const move = (name: string, to: number) => act(async () => { mockSheets[name].onAnimate(-1, to); });
const rest = (name: string, at: number) => act(async () => { mockSheets[name].onChange(at); });

test('Back closes a sheet that is still opening; before that it navigates', async () => {
  await render(<SheetModal name="a"><></></SheetModal>);
  expect(back()).toBe(false);
  await move('a', 0);
  expect(back()).toBe(true);
  expect(mockSheets.a.dismiss).toHaveBeenCalledTimes(1);
});

test('a sheet caught while closing and dragged back up still closes on Back', async () => {
  await render(<SheetModal name="a"><></></SheetModal>);
  await move('a', 0);
  await rest('a', 0);
  await move('a', -1); // the library reports nothing more when the drag returns it to the same index
  expect(back()).toBe(true);
  expect(mockSheets.a.dismiss).toHaveBeenCalledTimes(1);
});

test('a closed sheet no longer takes Back', async () => {
  await render(<SheetModal name="a"><></></SheetModal>);
  await move('a', 0);
  await rest('a', 0);
  await move('a', -1);
  await rest('a', -1);
  expect(back()).toBe(false);
});

test('the sheet stacked on top closes first', async () => {
  await render(<><SheetModal name="a"><></></SheetModal><SheetModal name="b"><></></SheetModal></>);
  await move('a', 0);
  await move('b', 0);
  await rest('a', 0); // the lower one comes to rest late
  back();
  expect(mockSheets.b.dismiss).toHaveBeenCalledTimes(1);
  expect(mockSheets.a.dismiss).not.toHaveBeenCalled();
  await move('b', -1);
  await rest('b', -1);
  back();
  expect(mockSheets.a.dismiss).toHaveBeenCalledTimes(1);
});

test("the caller's ref and callbacks still work", async () => {
  const ref = createRef<BottomSheetModal>();
  const onAnimate = jest.fn(), onChange = jest.fn(), onDismiss = jest.fn();
  await render(<SheetModal name="a" ref={ref} onAnimate={onAnimate} onChange={onChange} onDismiss={onDismiss}><></></SheetModal>);
  await move('a', 0);
  await act(async () => { mockSheets.a.onChange(0); mockSheets.a.onDismiss(); });
  expect(ref.current?.dismiss).toBe(mockSheets.a.dismiss);
  expect([onAnimate, onChange, onDismiss].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  expect(back()).toBe(false);
});

test('useBackHandler runs the latest callback and keeps its place in line across re-renders', async () => {
  const calls: string[] = [];
  const Step = ({ label }: { label: string }) => { useBackHandler(true, () => calls.push(label)); return null; };
  const root = await render(<Step label="one" />);
  const [first] = listeners;
  await act(async () => { root.render(<Step label="two" />); });
  expect(listeners).toEqual([first]);
  back();
  expect(calls).toEqual(['two']);
});
