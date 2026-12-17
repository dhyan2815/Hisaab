import { requireNativeModule } from 'expo';

type NavModeModule = { getNavigationMode(): number };

let native: NavModeModule | null = null;
try {
  // Android only. iOS, web, Expo Go and jest have no such module, and that is fine.
  native = requireNativeModule<NavModeModule>('HisaabNavMode');
} catch {
  native = null;
}

/** Android navigation mode: 0 = 3-button, 1 = 2-button, 2 = gestures, -1 = unknown. */
export function getNavigationMode(): number {
  try {
    return native ? native.getNavigationMode() : -1;
  } catch {
    return -1;
  }
}
