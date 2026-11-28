import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { FAB } from 'react-native-paper';
import { useAddSheet } from '../../src/components/AddSheet';
import { useLiveSettings } from '../../src/state/DbProvider';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) => (
  <MaterialCommunityIcons name={name} color={color as string} size={size} />
);

export default function TabLayout() {
  const { t } = useTranslation();
  const { openAddSheet } = useAddSheet();
  const { onboarded } = useLiveSettings();
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs screenOptions={{ animation: 'fade' }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: icon('home') }} />
      <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar'), tabBarIcon: icon('calendar-month') }} />
      <Tabs.Screen
        name="add"
        options={{
          title: t('tabs.add'),
          // Center + opens the Add sheet instead of navigating.
          tabBarButton: () => (
            <View style={styles.addWrap}>
              <FAB icon="plus" size="medium" accessibilityLabel={t('tabs.add')} onPress={() => openAddSheet()} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="reports" options={{ title: t('tabs.reports'), tabBarIcon: icon('chart-donut') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: icon('cog') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ addWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
