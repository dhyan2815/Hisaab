import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * How far the keyboard reaches up from the bottom of the screen, 0 when hidden.
 * The app is edge-to-edge (Expo 58), so Android never shrinks the window for the keyboard; screens
 * and dialogs make room themselves with this. RN's height leaves out the nav bar, so it's added back.
 */
export function useKeyboardInset(): number {
  const { bottom } = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height ? height + bottom : 0;
}
