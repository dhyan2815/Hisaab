import 'react-native-get-random-values'; // must be first: uuid needs crypto.getRandomValues on device
import i18n from '../src/i18n';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold } from '@expo-google-fonts/inter-tight';
import { MuktaVaani_400Regular, MuktaVaani_500Medium, MuktaVaani_600SemiBold, MuktaVaani_700Bold } from '@expo-google-fonts/mukta-vaani';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { AddSheetProvider } from '../src/components/AddSheet';
import { LaunchOverlay } from '../src/components/LaunchOverlay';
import { UndoDeleteProvider } from '../src/components/UndoSnackbar';
import { useKeyboardInset } from '../src/ui/keyboard';
import { formatINR } from '../src/lib/money';
import { toISTDate } from '../src/lib/dates';
import { registerAfterWrite } from '../src/events/afterEntryWrite';
import { checkBudgetAlerts } from '../src/notify/budgetAlerts';
import { ensurePermission, expoScheduler, notifyInWindow } from '../src/notify/channel';
import { rescheduleMonthlySummary } from '../src/notify/monthlySummary';
import { refreshCatalog } from '../src/notify/behavior/catalog';
import { runNudges } from '../src/notify/behavior/engine';
import { registerNudgeTask } from '../src/notify/behavior/task';
import { updateWidget } from '../src/widget/updateWidget';
import { useISTToday } from '../src/state/useISTToday';
import { httpRemote } from '../src/sync/remote';
import { startSync } from '../src/sync/useSync';
import { DbProvider, useDb, useLiveSettings } from '../src/state/DbProvider';
import { useAppTheme } from '../src/theme/theme';
import { headerOptions } from '../src/ui/header';
import { useThemeFade } from '../src/ui/themeFade';

export { ErrorBoundary } from 'expo-router';

// No loading screen: splash stays until fonts + migrations + presets are ready.
SplashScreen.preventAutoHideAsync();

if (__DEV__) {
  // Jest runs on Node's ICU; this proves Hermes formats INR and honours Asia/Kolkata too.
  // Whole rupees: 1 crore, en-IN grouping, no decimals.
  if (formatINR(10000000) !== '₹1,00,00,000') console.error('Hermes Intl: INR format wrong', formatINR(10000000));
  if (toISTDate(new Date('2026-11-28T18:31:00Z')) !== '2026-11-29') console.error('Hermes Intl: IST timezone ignored');
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...MaterialCommunityIcons.font,
    InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_700Bold,
    MuktaVaani_400Regular, MuktaVaani_500Medium, MuktaVaani_600SemiBold, MuktaVaani_700Bold,
  });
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
      {fontsLoaded && dbReady && <LaunchOverlay />}
    </GestureHandlerRootView>
  );
}

/** Inside DbProvider so theme + language come from the settings row. */
function ThemedApp() {
  const { db, userId, identity } = useDb();
  const settings = useLiveSettings();
  useEffect(() => {
    const api = process.env.EXPO_PUBLIC_API_URL;
    if (!api) {
      console.warn('EXPO_PUBLIC_API_URL not set: cloud backup off (see .env.example)');
      return;
    }
    return startSync(db, httpRemote(api, identity));
  }, [db, identity]);
  const { theme: themePref, language, summaryEnabled, onboarded } = settings;
  useEffect(() => {
    const offs = [
      registerAfterWrite((d) => checkBudgetAlerts(d, userId, new Date(), notifyInWindow)),
      registerAfterWrite((d) => rescheduleMonthlySummary(d, userId, new Date(), expoScheduler)),
      registerAfterWrite(updateWidget),
      registerAfterWrite((d) => runNudges(d, userId, new Date(), expoScheduler)),
    ];
    return () => offs.forEach((off) => off());
  }, [userId]);
  // Widget shows this db's totals in this language: refresh on start (also after Delete all data,
  // which remounts this tree), on a language switch, and at IST midnight while the app is open;
  // entry writes refresh it via afterEntryWrite.
  const istToday = useISTToday();
  useEffect(() => {
    updateWidget(db).catch((e) => console.warn('widget update failed', e));
  }, [db, language, istToday]);
  // On start and whenever the settings (or language, for the text) change. Not before onboarding,
  // so the permission prompt doesn't cover the onboarding screen.
  useEffect(() => {
    if (!onboarded) return;
    (async () => {
      await ensurePermission();
      await rescheduleMonthlySummary(db, userId, new Date(), expoScheduler);
    })().catch((e) => console.warn('scheduling notifications failed', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboarded, summaryEnabled, language, db, userId]);
  useEffect(() => {
    if (!onboarded || Platform.OS === 'web') return;
    registerNudgeTask().catch((e) => console.warn('registering the nudge task failed', e));
  }, [onboarded]);
  // Nudges (#41): on start, each new IST day, a language switch, and coming to or leaving the app
  // (settings and budget edits don't go through afterEntryWrite). Cached messages first, so an
  // offline or slow download never delays them.
  // Runs before onboarding too: the engine then cancels any nudge left from a previous account.
  useEffect(() => {
    const run = async () => {
      await runNudges(db, userId, new Date(), expoScheduler);
      const api = process.env.EXPO_PUBLIC_API_URL;
      if (!api) return;
      await refreshCatalog(db, api);
      await runNudges(db, userId, new Date(), expoScheduler);
    };
    const go = () => void run().catch((e) => console.warn('scheduling nudges failed', e));
    go();
    const sub = AppState.addEventListener('change', (state) => (state === 'active' || state === 'background') && go());
    return () => sub.remove();
  }, [onboarded, language, istToday, db, userId]);
  // Held back for a moment on light ↔ dark, so the old look can fade out.
  const { ref: fadeRef, shown: theme, overlay } = useThemeFade(useAppTheme(themePref, language));
  // Not during render: changeLanguage emits synchronously and react-i18next listeners setState.
  // A layout effect still runs before paint, so a gu user's first frame is already gu.
  useLayoutEffect(() => {
    if (i18n.language !== language) i18n.changeLanguage(language);
  }, [language]);

  const navTheme = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.background,
        text: theme.colors.onSurface,
        border: theme.colors.outlineVariant,
        notification: theme.colors.error,
      },
      fonts: {
        regular: { fontFamily: theme.font.regular, fontWeight: 'normal' as const },
        medium: { fontFamily: theme.font.medium, fontWeight: 'normal' as const },
        bold: { fontFamily: theme.font.semibold, fontWeight: 'normal' as const },
        heavy: { fontFamily: theme.font.bold, fontWeight: 'normal' as const },
      },
    };
  }, [theme]);

  return (
    <View style={{ flex: 1 }}>
      <View ref={fadeRef} collapsable={false} style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <PaperProvider theme={theme}>
          <ThemeProvider value={navTheme}>
            {/* Sheet modals portal into BottomSheetModalProvider, so any context AddForm reads must sit above it. */}
            <UndoDeleteProvider>
              <BottomSheetModalProvider>
                <AddSheetProvider>
                  {/* Screens only: sheets and dialogs portal outside this and make room themselves. */}
                  <KeyboardRoom>
                  <Stack screenOptions={{ ...headerOptions(theme), animation: 'default', gestureEnabled: true }}>
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
                  </Stack>
                  </KeyboardRoom>
                </AddSheetProvider>
              </BottomSheetModalProvider>
            </UndoDeleteProvider>
          </ThemeProvider>
        </PaperProvider>
      </View>
      {overlay}
      {/* Icon colour follows the app theme, which can differ from the device's. */}
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
    </View>
  );
}

/**
 * Edge-to-edge (Expo 58) never shrinks the window for the keyboard. Padding the screens by its
 * height brings back "adjustResize": scroll views shrink and keep the focused field in view.
 */
function KeyboardRoom({ children }: { children: ReactNode }) {
  const kb = useKeyboardInset();
  return <View style={{ flex: 1, paddingBottom: kb }}>{children}</View>;
}
