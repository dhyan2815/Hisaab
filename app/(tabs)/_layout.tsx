import { Redirect, Tabs, router } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Platform, ToastAndroid } from 'react-native';
import { IconButton } from 'react-native-paper';
import { SummaryTap } from '../../src/components/SummaryTap';
import { useNeedsOnboarding } from '../../src/state/DbProvider';
import { useT } from '../../src/theme/theme';
import { headerOptions } from '../../src/ui/header';
import { useMotion } from '../../src/ui/motion';
import { TabBar } from '../../src/ui/TabBar';
import { pageTransition } from '../../src/ui/transitions';

const EXIT_WINDOW_MS = 2000;
const HIDDEN = { href: null };
const renderTabBar = (props: ComponentProps<typeof TabBar>) => <TabBar {...props} />;

/** The other main tabs mount after launch, one at a time in this order: starting them all at once held up the first frame. */
const WARM_ORDER = ['calendar', 'reports', 'settings'];
const WARM_FIRST_MS = 700;
const WARM_NEXT_MS = 250;

/**
 * Four tabs; Add is a button in the center of the floating bar (TabBar), not a tab.
 * Sub-pages (Day, Search, Settings/*) are tab routes with no button, so the tab bar stays visible on them,
 * and backBehavior="history" makes Back retrace the actual path instead of jumping to Home.
 */
export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useT();
  const { colors } = theme;
  const needsOnboarding = useNeedsOnboarding();
  const { reduce } = useMotion();

  // At the root of history, Back shows a toast first and only exits on a second press within 2 s.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let last = 0;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (router.canGoBack()) return false; // navigation handles it
      const now = Date.now();
      if (now - last < EXIT_WINDOW_MS) return false; // second press: let Android exit
      last = now;
      ToastAndroid.show(t('tabs.exitHint'), ToastAndroid.SHORT);
      return true;
    });
    return () => sub.remove();
  }, [t]);

  const [warm, setWarm] = useState(0);
  useEffect(() => {
    if (needsOnboarding || warm >= WARM_ORDER.length) return;
    const timer = setTimeout(() => setWarm(warm + 1), warm ? WARM_NEXT_MS : WARM_FIRST_MS);
    return () => clearTimeout(timer);
  }, [needsOnboarding, warm]);

  // Memoised, all of it: the navigator restarts its page transition whenever any screen's options change.
  const options = useMemo(() => {
    const tab = (key: string, title: string) => ({
      title,
      // Stay live while hidden, so switching tabs doesn't re-render the page mid-transition.
      freezeOnBlur: false,
      // Mounted ahead of the first visit, so that visit doesn't pay for it (Reports' charts, the month grid).
      lazy: WARM_ORDER.indexOf(key) >= warm,
    });

    // Not `href: null`: expo-router 58 redirects a focused hidden tab to Home. TabBar simply shows no button for them.
    const sub = {
      headerLeft: () => (
        <IconButton
          icon="arrow-left"
          iconColor={colors.ink}
          accessibilityLabel={t('tabs.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      ),
    };
    return {
      index: tab('index', t('tabs.home')),
      calendar: tab('calendar', t('tabs.calendar')),
      reports: tab('reports', t('tabs.reports')),
      settings: tab('settings', t('tabs.settings')),
      search: { ...sub, title: t('search.title') },
      day: sub,
      account: { ...sub, title: t('profile.title') },
      budgets: { ...sub, title: t('budgets.title') },
      categories: { ...sub, title: t('manage.categories') },
      export: { ...sub, title: t('export.title') },
      paymentModes: { ...sub, title: t('manage.paymentModes') },
    };
  }, [t, colors, warm]);

  const screenOptions = useMemo(() => ({
    ...headerOptions(theme),
    // Hidden sub-pages skip re-rendering on every live-query change; they catch up when shown.
    freezeOnBlur: true,
    ...pageTransition(reduce),
  }), [theme, reduce]);

  if (needsOnboarding) return <Redirect href="/onboarding" />;

  return (
    <>
    <Tabs
      backBehavior="history"
      screenOptions={screenOptions}
      tabBar={renderTabBar}
    >
      <Tabs.Screen name="index" options={options.index} />
      <Tabs.Screen name="calendar" options={options.calendar} />
      {/* Kept as a route for the widget's hisaab://add link; hidden from the bar. */}
      <Tabs.Screen name="add" options={HIDDEN} />
      <Tabs.Screen name="reports" options={options.reports} />
      <Tabs.Screen name="settings" options={options.settings} />
      <Tabs.Screen name="search" options={options.search} />
      <Tabs.Screen name="day/[date]" options={options.day} />
      <Tabs.Screen name="settings/account" options={options.account} />
      <Tabs.Screen name="settings/budgets" options={options.budgets} />
      <Tabs.Screen name="settings/categories" options={options.categories} />
      <Tabs.Screen name="settings/export" options={options.export} />
      <Tabs.Screen name="settings/payment-modes" options={options.paymentModes} />
    </Tabs>
    {Platform.OS !== 'web' && <SummaryTap />}
    </>
  );
}
