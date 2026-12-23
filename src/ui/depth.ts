/**
 * The shadow levels (Flow). Light uses soft indigo; dark uses deeper black plus a faint top edge, because a
 * shadow alone does not show on near-black. Plain `boxShadow`: Android 9+ draws it (10+ for the inset edge),
 * older phones just stay flat.
 */
export const depth = (dark: boolean) => (dark ? DARK : LIGHT);

const LIGHT = {
  /** Resting cards and outlined chips. */
  rest: '0 1px 2px rgba(16,28,140,0.05), 0 4px 14px rgba(16,28,140,0.07)',
  /** Between the wallet's layers, cast upwards. */
  layer: '0 -4px 12px rgba(16,28,140,0.16)',
  /** Under the whole wallet. */
  wallet: '0 2px 4px rgba(16,28,140,0.10), 0 12px 26px rgba(16,28,140,0.24)',
  /** Things that float over the page. */
  float: '0 2px 6px rgba(16,28,140,0.08), 0 12px 28px rgba(16,28,140,0.18)',
  /** The bottom menu, cast upwards onto the page. */
  menu: '0 -4px 16px rgba(16,28,140,0.07)',
  /** Under the round report charts. */
  chart: '0 4px 12px rgba(16,28,140,0.18)',
  income: '0 3px 8px rgba(0,119,75,0.26)',
  expense: '0 3px 8px rgba(210,28,69,0.24)',
} as const;

const DARK: Record<keyof typeof LIGHT, string> = {
  rest: 'inset 0 1px 0 rgba(255,255,255,0.045), 0 6px 16px rgba(0,0,0,0.45)',
  layer: '0 -5px 14px rgba(7,8,11,0.34)',
  wallet: 'inset 0 1px 0 rgba(201,208,255,0.14), 0 14px 28px rgba(0,0,0,0.60)',
  float: 'inset 0 1px 0 rgba(255,255,255,0.07), 0 14px 30px rgba(0,0,0,0.65)',
  menu: '0 -6px 18px rgba(0,0,0,0.50)',
  chart: '0 6px 16px rgba(0,0,0,0.55)',
  income: '0 3px 10px rgba(62,230,160,0.20)',
  expense: '0 3px 10px rgba(255,92,122,0.20)',
};
