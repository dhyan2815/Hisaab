import { useEffect, useState } from 'react';
import { Keyboard, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from './useBottomInset';

/**
 * How far the keyboard reaches up from the bottom of the screen, 0 when hidden.
 * The app is edge-to-edge (Expo 58), so Android never shrinks the window for the keyboard; screens
 * and dialogs make room themselves with this. RN's height leaves out the nav bar, so it's added back.
 */
export function useKeyboardInset(): number {
  const bottom = useBottomInset();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height ? height + bottom : 0;
}

/** Space kept clear above and below a dialog (dp). */
export const DIALOG_GAP = 16;
/** A dialog is never squeezed below this, however small the screen or tall the keyboard. */
export const DIALOG_MIN_HEIGHT = 240;

/**
 * Tallest a dialog may be: the window minus the status bar, the keyboard (or the nav bar when it is
 * closed) and a gap each side. Pure so it can be tested without a device.
 */
export function dialogMaxHeight(windowHeight: number, keyboardInset: number, topInset: number, bottomInset: number): number {
  const reserved = topInset + (keyboardInset || bottomInset) + DIALOG_GAP * 2;
  return Math.max(DIALOG_MIN_HEIGHT, windowHeight - reserved);
}

/**
 * Style for a Paper `Dialog` that has to share the screen with the keyboard: lifts it above the
 * keyboard and caps its height to what is left, so the title and the action buttons are never
 * pushed under the status bar or behind the keyboard. Put long content in a `Dialog.ScrollArea`
 * (it shrinks to fit) so only the body scrolls.
 */
export function useDialogFrame(): ViewStyle {
  const kb = useKeyboardInset();
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const bottom = useBottomInset();
  return { marginBottom: kb, maxHeight: dialogMaxHeight(height, kb, top, bottom) };
}
