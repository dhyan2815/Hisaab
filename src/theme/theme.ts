import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { configureFonts, MD3DarkTheme, MD3LightTheme, useTheme, type MD3Theme } from 'react-native-paper';
import { FONTS, HERO_EXPENSE, PALETTE, RADIUS, type FontSet, type Palette } from './tokens';

export type ThemePref = 'system' | 'light' | 'dark';
export type Lang = 'en' | 'gu';

type ExtraColors = Palette & { expense: string; income: string };
export type AppTheme = MD3Theme & {
  colors: MD3Theme['colors'] & ExtraColors;
  /** Text fonts for the app language; `num` is always Inter Tight (amounts, tabular figures). */
  font: FontSet & { num: FontSet };
};

function fontsFor(f: FontSet) {
  // Android needs one family per weight; fontWeight stays 'normal' or the custom family is dropped.
  const v = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0) => ({
    fontFamily, fontSize, lineHeight, letterSpacing, fontWeight: 'normal' as const,
  });
  const fonts = configureFonts({
    config: {
      displayLarge: v(f.semibold, 57, 64, -1),
      displayMedium: v(f.semibold, 45, 52, -0.8),
      displaySmall: v(f.semibold, 36, 44, -0.6),
      headlineLarge: v(f.semibold, 32, 40, -0.6),
      headlineMedium: v(f.semibold, 26, 32, -0.5),
      headlineSmall: v(f.semibold, 22, 28, -0.3),
      titleLarge: v(f.semibold, 22, 28, -0.2),
      titleMedium: v(f.semibold, 17, 24),
      titleSmall: v(f.semibold, 14, 20),
      labelLarge: v(f.semibold, 14, 20),
      labelMedium: v(f.semibold, 12, 16, 0.2),
      labelSmall: v(f.semibold, 11, 16, 0.4),
      bodyLarge: v(f.regular, 16, 24),
      bodyMedium: v(f.regular, 14, 20),
      bodySmall: v(f.regular, 13, 18),
      default: v(f.regular, 14, 20),
    },
  });
  // Drop lineHeight from `default`: variant-less <Text> that sets only a bigger fontSize (amounts,
  // dates) would keep 20 and get its glyphs clipped on Android. Paper's own default has none either.
  const { lineHeight: _clip, ...base } = fonts.default as typeof fonts.default & { lineHeight?: number };
  return { ...fonts, default: base };
}

/** Midnight Ledger palette mapped onto Paper MD3. Pure, so it can be tested. */
export function buildTheme(dark: boolean, lang: Lang = 'en'): AppTheme {
  const p = dark ? PALETTE.dark : PALETTE.light;
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    dark,
    roundness: RADIUS.button / 5, // MD3 buttons are 5 × roundness = 14
    fonts: fontsFor(FONTS[lang]),
    font: { ...FONTS[lang], num: FONTS.en },
    colors: {
      ...base.colors,
      ...p,
      primary: p.primary,
      onPrimary: p.onPrimary,
      primaryContainer: p.primaryContainer,
      onPrimaryContainer: p.onPrimaryContainer,
      secondary: p.primary,
      onSecondary: p.onPrimary,
      secondaryContainer: p.primaryContainer,
      onSecondaryContainer: p.onPrimaryContainer,
      tertiary: p.accent,
      onTertiary: p.onAccent,
      tertiaryContainer: p.container2,
      onTertiaryContainer: p.accent,
      error: p.expense,
      onError: dark ? p.ground : '#FFFFFF',
      errorContainer: p.container2,
      onErrorContainer: p.expense,
      background: p.ground,
      onBackground: p.ink,
      surface: p.surface,
      onSurface: p.ink,
      surfaceVariant: p.container,
      onSurfaceVariant: p.muted,
      outline: p.outline,
      outlineVariant: p.hairline,
      inverseSurface: p.snackbar,
      inverseOnSurface: p.onSnackbar,
      inversePrimary: p.snackbarAction,
      backdrop: p.scrim,
      elevation: {
        level0: 'transparent',
        level1: p.surface,
        level2: p.container,
        level3: p.surface,
        level4: p.container,
        level5: p.container2,
      },
      expense: p.expense,
      income: p.income,
    },
  };
}

/**
 * Colours inside the wallet's pocket on Home: deep indigo with light text in both themes. Provide it around the
 * pocket so the total picks it up through useT(). `ground` is the pocket's own background.
 */
export function heroTheme(theme: AppTheme): AppTheme {
  const { ink, income, onPrimaryContainer: muted } = PALETTE.dark;
  const ground = theme.dark ? PALETTE.dark.primaryContainer : PALETTE.light.onPrimaryContainer;
  return { ...theme, colors: { ...theme.colors, ground, ink, onSurface: ink, muted, income, expense: HERO_EXPENSE } };
}

/** Light/dark follows the system unless overridden in Settings. */
export function useAppTheme(pref: ThemePref = 'system', lang: Lang = 'en'): AppTheme {
  const system = useColorScheme();
  const dark = pref === 'system' ? system === 'dark' : pref === 'dark';
  return useMemo(() => buildTheme(dark, lang), [dark, lang]);
}

export const useAppColors = () => (useTheme() as AppTheme).colors;
/** The whole app theme (colors + fonts) inside PaperProvider. */
export const useT = () => useTheme() as AppTheme;
