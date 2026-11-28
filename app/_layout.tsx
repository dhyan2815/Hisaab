import 'react-native-get-random-values'; // must be first: uuid needs crypto.getRandomValues on device
import i18n from '../src/i18n';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { AddSheetProvider } from '../src/components/AddSheet';
import { UndoDeleteProvider } from '../src/components/UndoSnackbar';
import { formatINR } from '../src/lib/money';
import { toISTDate } from '../src/lib/dates';
import { registerAfterWrite } from '../src/events/afterEntryWrite';
import { checkBudgetAlerts } from '../src/notify/budgetAlerts';
import { notifyNow } from '../src/notify/channel';
import { DbProvider, useDb, useLiveSettings } from '../src/state/DbProvider';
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
      <DbProvider onReady={onDbReady}>{fontsLoaded && <ThemedApp />}</DbProvider>
    </GestureHandlerRootView>
  );
}

/** Inside DbProvider so theme + language come from the settings row. */
function ThemedApp() {
  const { userId } = useDb();
  const { theme: themePref, language } = useLiveSettings();
  useEffect(() => registerAfterWrite((db) => checkBudgetAlerts(db, userId, new Date(), notifyNow)), [userId]);
  const theme = useAppTheme(themePref);
  // Synchronous (resources are bundled), so a gu user's first frame is already gu.
  if (i18n.language !== language) i18n.changeLanguage(language);

  const navTheme = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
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
  }, [theme]);

  return (
    <PaperProvider theme={theme}>
      <ThemeProvider value={navTheme}>
        <BottomSheetModalProvider>
          <UndoDeleteProvider>
            <AddSheetProvider>
              <Stack screenOptions={{ animation: 'default', gestureEnabled: true }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
              </Stack>
            </AddSheetProvider>
          </UndoDeleteProvider>
        </BottomSheetModalProvider>
      </ThemeProvider>
    </PaperProvider>
  );
}
