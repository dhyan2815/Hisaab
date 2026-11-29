import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** The 12 colours v1 shipped with. Kept first and unchanged: category rows store them. */
export const LEGACY_SWATCHES: readonly string[] = [
  '#E53935', '#D81B60', '#8E24AA', '#5E35B1', '#3949AB', '#1E88E5',
  '#00ACC1', '#00897B', '#43A047', '#FDD835', '#FB8C00', '#6D4C41',
];

/** Category colours (#19): the legacy 12, then 12 more, each with avatar contrast ≥ 3 in light and dark. */
export const SWATCHES: readonly string[] = [
  ...LEGACY_SWATCHES,
  '#C62828', '#AD1457', '#6A1B9A', '#4527A0', '#283593', '#0277BD',
  '#00838F', '#00695C', '#2E7D32', '#558B2F', '#BF360C', '#546E7A',
];

export type IconGroup = 'food' | 'transport' | 'home' | 'health' | 'shopping' | 'money' | 'other';

/** Icons by theme for the expanded picker. Includes every v1 icon and every preset's icon. */
export const ICON_GROUPS: readonly { group: IconGroup; icons: readonly Icon[] }[] = [
  { group: 'food', icons: ['silverware-fork-knife', 'food', 'coffee', 'cup', 'pizza', 'hamburger', 'noodles', 'food-apple', 'glass-cocktail', 'cake-variant', 'ice-cream', 'bread-slice'] },
  { group: 'transport', icons: ['gas-station', 'bus', 'train', 'car', 'motorbike', 'airplane', 'taxi', 'bike', 'subway-variant', 'ferry', 'parking', 'ev-station', 'car-wrench'] },
  { group: 'home', icons: ['home', 'lightbulb', 'water', 'flash', 'wifi', 'cellphone', 'television', 'sofa', 'washing-machine', 'fridge', 'key-variant', 'broom', 'fire', 'hammer-wrench', 'tools'] },
  { group: 'health', icons: ['medical-bag', 'pill', 'dumbbell', 'hospital-box', 'tooth', 'stethoscope', 'heart-pulse', 'spa', 'run', 'yoga'] },
  { group: 'shopping', icons: ['cart', 'basket', 'shopping', 'tshirt-crew', 'store', 'shoe-sneaker', 'lipstick', 'face-woman-shimmer', 'gift', 'gift-open', 'laptop', 'sunglasses', 'watch', 'tag'] },
  { group: 'money', icons: ['bank', 'cash', 'credit-card', 'credit-card-outline', 'wallet', 'qrcode', 'piggy-bank', 'percent', 'briefcase', 'cash-refund', 'bank-transfer', 'chart-line', 'cash-multiple', 'hand-coin', 'receipt'] },
  { group: 'other', icons: ['school', 'book-open-variant', 'movie-open', 'music', 'gamepad-variant', 'heart', 'paw', 'baby-carriage', 'account-group', 'church', 'ticket', 'palette', 'beach', 'dots-horizontal'] },
];

export const ALL_ICONS: readonly Icon[] = ICON_GROUPS.flatMap((g) => g.icons);

/** The first 10 shown, collapsed, for what's being edited. */
export const FIRST_ICONS: Record<'expense' | 'income' | 'paymentMode', readonly Icon[]> = {
  expense: ['silverware-fork-knife', 'cart', 'gas-station', 'bus', 'home', 'lightbulb', 'cellphone', 'medical-bag', 'shopping', 'movie-open'],
  income: ['cash', 'bank', 'briefcase', 'gift-open', 'percent', 'piggy-bank', 'cash-refund', 'laptop', 'store', 'chart-line'],
  paymentMode: ['cash', 'qrcode', 'credit-card', 'credit-card-outline', 'bank', 'bank-transfer', 'wallet', 'cellphone', 'hand-coin', 'piggy-bank'],
};

/** Collapsed picker: the first `n`, but a pick beyond them takes the last slot so it's always visible. */
export function collapsedItems<T>(all: readonly T[], selected: T | undefined, n = 10): T[] {
  const head = all.slice(0, n);
  if (selected === undefined || head.includes(selected) || !all.includes(selected)) return head;
  return [...head.slice(0, n - 1), selected];
}
