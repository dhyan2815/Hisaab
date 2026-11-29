import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useLiveSettings } from '../../src/state/DbProvider';
import { useT } from '../../src/theme/theme';
import { headerOptions } from '../../src/ui/header';
import { MOTION } from '../../src/ui/motion';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Four tabs; Add is the floating pill on Home, Calendar and Day detail, not a tab. */
export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useT();
  const { colors, font } = theme;
  const { onboarded } = useLiveSettings();
  if (!onboarded) return <Redirect href="/onboarding" />;

  const tab = (name: IconName, title: string) => ({
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <View style={[styles.indicator, focused && { backgroundColor: colors.primaryContainer }]}>
        <MaterialCommunityIcons name={name} size={22} color={focused ? colors.ink : colors.muted} />
      </View>
    ),
    tabBarLabel: ({ focused }: { focused: boolean }) => (
      <Text style={[styles.label, { color: focused ? colors.ink : colors.muted, fontFamily: focused ? font.bold : font.medium }]}>{title}</Text>
    ),
  });

  return (
    <Tabs
      screenOptions={{
        ...headerOptions(theme),
        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: MOTION.fast } },
        tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.hairline, borderTopWidth: StyleSheet.hairlineWidth, height: 86, paddingTop: 10, elevation: 0 },
      }}
    >
      <Tabs.Screen name="index" options={tab('home-outline', t('tabs.home'))} />
      <Tabs.Screen name="calendar" options={tab('calendar-blank-outline', t('tabs.calendar'))} />
      {/* Kept as a route for the widget's hisaab://add link; hidden from the bar. */}
      <Tabs.Screen name="add" options={{ href: null }} />
      <Tabs.Screen name="reports" options={tab('chart-donut', t('tabs.reports'))} />
      <Tabs.Screen name="settings" options={tab('cog-outline', t('tabs.settings'))} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  indicator: { width: 58, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, marginTop: 4 },
});
