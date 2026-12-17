/** Standard height of Android's 3-button (and 2-button) navigation bar, in dp. */
export const BUTTON_NAV_HEIGHT = 48;

/**
 * The space to keep clear at the bottom of the screen for the system navigation bar.
 * Some phones (seen on a Motorola Edge 50 Fusion) report a bottom inset of 0 while the navigation buttons are
 * drawn over the app, so in button modes the reported value is raised to the standard bar height. Gesture
 * mode (2) and unknown (-1) keep whatever the system reports.
 */
export function resolveBottomInset(reported: number, navMode: number): number {
  return navMode === 0 || navMode === 1 ? Math.max(reported, BUTTON_NAV_HEIGHT) : reported;
}
