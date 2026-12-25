import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * While `active`, Android Back runs `onBack` instead of navigating. The newest handler runs first, so this one
 * registers only when `active` turns on: a re-render must not jump ahead of a dialog opened on top.
 */
export function useBackHandler(active: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { latest.current(); return true; });
    return () => sub.remove();
  }, [active]);
}
