import { useMaterial3Theme } from '@pchmn/expo-material3-theme';
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { MD3DarkTheme, MD3LightTheme, useTheme, type MD3Theme } from 'react-native-paper';

export type ThemePref = 'system' | 'light' | 'dark';

const MONEY = {
  light: { expense: '#C62828', income: '#2E7D32' },
  dark: { expense: '#EF9A9A', income: '#A5D6A7' },
};

export type AppTheme = MD3Theme & { colors: MD3Theme['colors'] & { expense: string; income: string } };

/** MD3 theme: Material You colors on Android 12+, fallback seed elsewhere. */
export function useAppTheme(pref: ThemePref = 'system'): AppTheme {
  const system = useColorScheme();
  const { theme } = useMaterial3Theme({ fallbackSourceColor: '#4F46E5' });
  const dark = pref === 'system' ? system === 'dark' : pref === 'dark';
  return useMemo(() => {
    const base = dark ? MD3DarkTheme : MD3LightTheme;
    return {
      ...base,
      colors: { ...base.colors, ...(dark ? theme.dark : theme.light), ...(dark ? MONEY.dark : MONEY.light) },
    } as AppTheme;
  }, [dark, theme]);
}

export const useAppColors = () => (useTheme() as AppTheme).colors;
