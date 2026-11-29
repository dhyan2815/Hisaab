import * as Haptics from 'expo-haptics';

export type HapticKind = 'selection' | 'light' | 'success' | 'medium' | 'warning';

/** The only entry point to expo-haptics. Never throws; unsupported devices just do nothing. */
export function haptic(kind: HapticKind): void {
  const p =
    kind === 'selection' ? Haptics.selectionAsync()
    : kind === 'success' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : kind === 'warning' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
    : kind === 'light' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  p.catch(() => {});
}
