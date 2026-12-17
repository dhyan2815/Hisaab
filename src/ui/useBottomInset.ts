import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getNavigationMode } from '../../modules/hisaab-nav-mode';
import { resolveBottomInset } from './bottomInset';

// The setting can only change by leaving the app, and a restart picks it up, so read it once.
const navMode = Platform.OS === 'android' ? getNavigationMode() : -1;

/** Bottom safe-area inset that always clears the 3-button navigation bar. Use this instead of useSafeAreaInsets().bottom. */
export function useBottomInset(): number {
  const { bottom } = useSafeAreaInsets();
  return resolveBottomInset(bottom, navMode);
}
