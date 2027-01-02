import 'react-native-get-random-values'; // must be first: uuid needs crypto.getRandomValues on device
import i18n from '../src/i18n';
import * as Sentry from '@sentry/react-native';
import { Observe, ObserveRoot } from 'expo-observe';
import { initCrashReporting } from '../src/lib/crash';

initCrashReporting();
// Performance only. Errors stay with Sentry, which scrubs amounts and notes; Observe would send them raw.
// configure() replaces the whole config on each call, so keep every option here.
Observe.configure({
  errorHandlingEnabled: false,
  integrations: { 'expo-router': { filteredParams: ['text', 'minRupees', 'maxRupees'] } },
});

import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ErrorBoundary as RouterErrorBoundary, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { signedOutElsewhere, wipeLocal } from '../src/auth/accountActions';
import { googleSignOut } from '../src/auth/googleClient';
import { signOutIdentity } from '../src/auth/identity';
import { secureStore } from '../src/auth/secureStore';
import { AddSheetProvider } from '../src/components/AddSheet';
import { LaunchOverlay } from '../src/components/LaunchOverlay';
import { SignInAgainDialog } from '../src/components/SignInAgainDialog';
import { UndoDeleteProvider } from '../src/components/UndoSnackbar';
import { useKeyboardInset } from '../src/ui/keyboard';
import { formatINR } from '../src/lib/money';
import { toISTDate } from '../src/lib/dates';
import { getSettings } from '../src/db/repo/settings';
import { flushAfterWrite, registerAfterWrite } from '../src/events/afterEntryWrite';
import { checkBudgetAlerts } from '../src/notify/budgetAlerts';
import { ensurePermission, expoScheduler, notifyInWindow } from '../src/notify/channel';
import { rescheduleMonthlySummary } from '../src/notify/monthlySummary';
import { refreshCatalog } from '../src/notify/behavior/catalog';
import { runNudges } from '../src/notify/behavior/engine';
import { registerNudgeTask } from '../src/notify/behavior/task';
import { updateWidget } from '../src/widget/updateWidget';
import { useISTToday } from '../src/state/useISTToday';
import { httpRemote } from '../src/sync/remote';
import { hasUnsyncedChanges } from '../src/sync/sync';
import { askSignIn, startSync } from '../src/sync/useSync';
import { DbProvider, useDb, useLiveSettings } from '../src/state/DbProvider';
import { LAUNCH_FONTS } from '../src/theme/fonts';
import { useAppTheme } from '../src/theme/theme';
import { headerOptions } from '../src/ui/header';
import { useThemeFade } from '../src/ui/themeFade';

/** Expo Router catches render errors before Sentry sees them, so report them here. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => {
    Sentry.captureException(props.error);
  }, [props.error]);
  return <RouterErrorBoundary {...props} />;
}

// No loading screen: splash stays until fonts + migrations + presets are ready.
SplashScreen.preventAutoHideAsync();

if (__DEV__) {
  // Jest runs on Node's ICU; this proves Hermes formats INR and honours Asia/Kolkata too.
  // Whole rupees: 1 crore, en-IN grouping, no decimals.
  if (formatINR(10000000) !== '₹1,00,00,000') console.error('Hermes Intl: INR format wrong', formatINR(10000000));
  if (toISTDate(new Date('2026-11-28T18:31:00Z')) !== '2026-11-29') console.error('Hermes Intl: IST timezone ignored');
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(LAUNCH_FONTS);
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
  const { theme: themePref, language } = useLiveSettings();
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

  const screenOptions = useMemo(() => ({ ...headerOptions(theme), animation: 'default' as const, gestureEnabled: true }), [theme]);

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
                  <Stack screenOptions={screenOptions}>
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
                  </Stack>
                  </KeyboardRoom>
                </AddSheetProvider>
              </BottomSheetModalProvider>
            </UndoDeleteProvider>
            <SignInAgainDialog />
          </ThemeProvider>
        </PaperProvider>
      </View>
      {overlay}
      <BackgroundWork />
      {/* Icon colour follows the app theme, which can differ from the device's. */}
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <NavigationBar style={theme.dark ? 'light' : 'dark'} />
    </View>
  );
}

/** How long after launch the background work (widget, notifications) waits. */
const SETTLE_MS = 1500;

/**
 * Sync, notifications and the widget. Draws nothing: a component of its own, so a new day or a settings change
 * re-runs these effects without re-rendering the whole app.
 */
function BackgroundWork() {
  const { db, userId, identity, restart } = useDb();
  const { language, onboarded } = useLiveSettings();
  // The first moments after launch belong to the screen and the first tap.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    const api = process.env.EXPO_PUBLIC_API_URL;
    if (!api) {
      console.warn('EXPO_PUBLIC_API_URL not set: cloud backup off (see .env.example)');
      return;
    }
    let handled = false; // once per start: a wipe must not run twice, and "Not now" isn't asked again after every save
    const onSignedOut = () => {
      if (handled) return;
      handled = true;
      signedOutElsewhere({
        unsynced: () => hasUnsyncedChanges(db),
        ask: () => askSignIn(true),
        restart,
        wipeAndForget: async () => {
          await wipeLocal(db, () => Notifications.cancelAllScheduledNotificationsAsync());
          await signOutIdentity(secureStore);
          await googleSignOut();
        },
      }).catch((e) => console.warn('signing out after another phone failed', e));
    };
    // Synced entries can fill a month that had none (#103). Before onboarding nothing is scheduled; the effect below does it after.
    const refreshSummary = async () => {
      if (getSettings(db, userId).onboarded) await rescheduleMonthlySummary(db, new Date(), expoScheduler);
    };
    return startSync(db, httpRemote(api, identity), identity.linked ? onSignedOut : undefined, refreshSummary);
  }, [db, identity, restart, userId]);
  useEffect(() => {
    const offs = [
      registerAfterWrite((d) => checkBudgetAlerts(d, userId, new Date(), notifyInWindow)),
      registerAfterWrite((d) => rescheduleMonthlySummary(d, new Date(), expoScheduler)),
      registerAfterWrite(updateWidget),
      registerAfterWrite((d) => runNudges(d, userId, new Date(), expoScheduler)),
    ];
    // Android stops timers in the background, so work queued by a save just before leaving runs now.
    const sub = AppState.addEventListener('change', (state) => state !== 'active' && flushAfterWrite());
    return () => { sub.remove(); offs.forEach((off) => off()); };
  }, [userId]);
  // Widget shows this db's totals in this language: refresh on start (also after Delete all data,
  // which remounts this tree), on a language switch, and at IST midnight while the app is open;
  // entry writes refresh it via afterEntryWrite.
  const istToday = useISTToday();
  useEffect(() => {
    if (!settled) return;
    updateWidget(db).catch((e) => console.warn('widget update failed', e));
  }, [db, language, istToday, settled]);
  // On start and whenever the language (for the text) changes. Not before onboarding,
  // so the permission prompt doesn't cover the onboarding screen.
  useEffect(() => {
    if (!onboarded || !settled) return;
    (async () => {
      await ensurePermission();
      await rescheduleMonthlySummary(db, new Date(), expoScheduler);
    })().catch((e) => console.warn('scheduling notifications failed', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboarded, language, db, settled]);
  useEffect(() => {
    if (!onboarded || !settled || Platform.OS === 'web') return;
    registerNudgeTask().catch((e) => console.warn('registering the nudge task failed', e));
  }, [onboarded, settled]);
  // Nudges (#41): on start, each new IST day, a language switch, and coming to or leaving the app
  // (settings and budget edits don't go through afterEntryWrite). Cached messages first, so an
  // offline or slow download never delays them.
  // Runs before onboarding too: the engine then cancels any nudge left from a previous account.
  useEffect(() => {
    if (!settled) return;
    const run = async (download: boolean) => {
      await runNudges(db, userId, new Date(), expoScheduler);
      const api = process.env.EXPO_PUBLIC_API_URL;
      if (!api || !download) return;
      if (await refreshCatalog(db, api)) await runNudges(db, userId, new Date(), expoScheduler);
    };
    const go = (download: boolean) => void run(download).catch((e) => console.warn('scheduling nudges failed', e));
    go(true);
    const sub = AppState.addEventListener('change', (state) => (state === 'active' || state === 'background') && go(state === 'active'));
    return () => sub.remove();
  }, [onboarded, language, istToday, db, userId, settled]);
  return null;
}

/**
 * Edge-to-edge (Expo 58) never shrinks the window for the keyboard. Padding the screens by its
 * height brings back "adjustResize": scroll views shrink and keep the focused field in view.
 */
function KeyboardRoom({ children }: { children: ReactNode }) {
  const kb = useKeyboardInset();
  return <View style={{ flex: 1, paddingBottom: kb }}>{children}</View>;
}

export default Sentry.wrap(ObserveRoot.wrap(RootLayout));
