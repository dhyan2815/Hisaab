import 'react-native-get-random-values'; // must be first: uuid needs crypto.getRandomValues on device
import '../src/i18n';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { AddSheetProvider } from '../src/components/AddSheet';
import { UndoDeleteProvider } from '../src/components/UndoSnackbar';
import { formatINR } from '../src/lib/money';
import { toISTDate } from '../src/lib/dates';
import { DbProvider } from '../src/state/DbProvider';
import { useAppTheme } from '../src/theme/theme';

export { ErrorBoundary } from 'expo-router';

// No loading screen: splash stays until fonts + migrations + presets are ready.
SplashScreen.preventAutoHideAsync();

if (__DEV__) {
  // Jest runs on Node's ICU; this proves Hermes formats INR and honours Asia/Kolkata too.
  if (formatINR(10000000) !== '₹1,00,000.00') console.error('Hermes Intl: INR format wrong', formatINR(10000000));
  if (toISTDate(new Date('2026-11-28T18:31:00Z')) !== '2026-11-29') console.error('Hermes Intl: IST timezone ignored');
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(MaterialCommunityIcons.font);
  const [dbReady, setDbReady] = useState(false);
  const onDbReady = useCallback(() => setDbReady(true), []);
  const theme = useAppTheme('system'); // Task 9 reads settings.theme

  const base = theme.dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.onSurface,
      border: theme.colors.outlineVariant,
      notification: theme.colors.error,
    },
  };

  useEffect(() => {
    if (fontError) {
      SplashScreen.hideAsync();
      throw fontError;
    }
  }, [fontError]);
  useEffect(() => {
    if (fontsLoaded && dbReady) SplashScreen.hideAsync();
  }, [fontsLoaded, dbReady]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PaperProvider theme={theme}>
        <ThemeProvider value={navTheme}>
          <DbProvider onReady={onDbReady}>
            {fontsLoaded && (
              <BottomSheetModalProvider>
                <UndoDeleteProvider>
                  <AddSheetProvider>
                    <Stack screenOptions={{ animation: 'default', gestureEnabled: true }}>
                      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    </Stack>
                  </AddSheetProvider>
                </UndoDeleteProvider>
              </BottomSheetModalProvider>
            )}
          </DbProvider>
        </ThemeProvider>
      </PaperProvider>
    </GestureHandlerRootView>
  );
}
