import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { List, useTheme } from 'react-native-paper';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <List.Item
        title={t('favorites.title')}
        left={(p) => <List.Icon {...p} icon="star-outline" />}
        right={(p) => <List.Icon {...p} icon="chevron-right" />}
        onPress={() => router.push('/settings/favorites')}
      />
    </ScrollView>
  );
}
