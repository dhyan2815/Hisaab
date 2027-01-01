/**
 * Midnight Ledger design tokens (S00 Design system). Fixed palette on every phone: no Material You.
 * Also hardcoded in src/widget/TodayWidget.tsx, which can't read the Paper theme.
 */

export const PALETTE = {
  dark: {
    ground: '#07080B',
    surface: '#111318',
    container: '#171A21',
    container2: '#222631',
    hairline: '#1C1F27',
    /** The floating All / Cash / Online bar, drawn see-through over the blurred page. */
    glass: '#282C37',
    outline: '#2C313D',
    ink: '#F2F4F8',
    muted: '#959CAC',
    primary: '#8C9BFF',
    onPrimary: '#0A0D2E',
    primaryContainer: '#1B2050',
    onPrimaryContainer: '#C9D0FF',
    accent: '#FFB547',
    onAccent: '#1A1200',
    expense: '#FF5C7A',
    income: '#3EE6A0',
    warn: '#FFB547',
    warnBar: '#FFB547',
    scrim: 'rgba(0,0,0,0.62)',
    tabBar: '#0C0E13',
    fab: '#F2F4F8',
    onFab: '#07080B',
    snackbar: '#F2F4F8',
    onSnackbar: '#07080B',
    snackbarAction: '#3446E6',
  },
  light: {
    ground: '#F4F5F7',
    surface: '#FFFFFF',
    container: '#ECEEF2',
    container2: '#E2E5EB',
    hairline: '#E6E8EE',
    glass: '#FFFFFF',
    outline: '#D3D7DF',
    ink: '#0B0D12',
    muted: '#545B6A',
    primary: '#3446E6',
    onPrimary: '#FFFFFF',
    primaryContainer: '#E3E7FF',
    onPrimaryContainer: '#101C8C',
    accent: '#B26A00',
    onAccent: '#FFFFFF',
    expense: '#D21C45',
    income: '#00774B',
    warn: '#8F5400',
    warnBar: '#E39A1C',
    scrim: 'rgba(11,13,18,0.4)',
    tabBar: '#FFFFFF',
    fab: '#0B0D12',
    onFab: '#FFFFFF',
    snackbar: '#0B0D12',
    onSnackbar: '#F2F4F8',
    snackbarAction: '#8C9BFF',
  },
} as const;

/** Expense on Home's indigo balance card, in both themes: the usual red is too deep to read there. */
export const HERO_EXPENSE = '#FF8AA0';

/** Home's wallet, the same in both themes except the pocket's glow. Green and red only ever sit on `strip`, also behind each card's amount. */
export const WALLET = {
  online: ['#8C9BFF', '#A3AFFF'],
  cash: ['#C9D0FF', '#E3E7FF'],
  ink: '#0A0D2E',
  strip: 'rgba(255,255,255,0.9)',
  income: '#00774B',
  expense: '#D21C45',
  zero: '#545B6A',
  /** On the indigo Settings card: the backup button's fill and the track of its ring. */
  button: 'rgba(255,255,255,0.1)',
  ringTrack: 'rgba(242,244,248,0.2)',
  glow: { dark: '#2A3180', light: '#1F2DB4' },
} as const;

/** The Today bar's two gradients. */
export const FLOW = {
  dark: { income: ['#1FBF83', '#3EE6A0'], expense: ['#FF8AA0', '#FF5C7A'] },
  light: { income: ['#00774B', '#0A9A64'], expense: ['#E5476A', '#D21C45'] },
} as const;

export type Palette = { [K in keyof (typeof PALETTE)['dark']]: string };

/** Corner radii (dp). Chips and the FAB are pills. */
export const RADIUS = { card: 20, sheet: 28, button: 14, key: 14, chip: 999, fab: 999, dialog: 28, avatar: 999 } as const;

/** Inter Tight for Latin and every amount; Mukta Vaani for text when the app language is Gujarati. */
export const FONTS = {
  en: { regular: 'InterTight_400Regular', medium: 'InterTight_500Medium', semibold: 'InterTight_600SemiBold', bold: 'InterTight_700Bold' },
  gu: { regular: 'MuktaVaani_400Regular', medium: 'MuktaVaani_500Medium', semibold: 'MuktaVaani_600SemiBold', bold: 'MuktaVaani_700Bold' },
} as const;

export type FontSet = { regular: string; medium: string; semibold: string; bold: string };

/** Type scale: amount 52/600 tabular, headline 26, title 22/17, body 16, supporting 13. */
export const TYPE = { amount: 52, headline: 26, title: 22, titleSmall: 17, body: 16, supporting: 13, label: 11 } as const;
