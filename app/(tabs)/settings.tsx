import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { List, useTheme } from 'react-native-paper';

const LINKS: { title: string; icon: string; href: Href }[] = [
  { title: 'manage.categories', icon: 'shape-outline', href: '/settings/categories' },
  { title: 'manage.paymentModes', icon: 'wallet-outline', href: '/settings/payment-modes' },
  { title: 'favorites.title', icon: 'star-outline', href: '/settings/favorites' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {LINKS.map((l) => (
        <List.Item
          key={l.title}
          title={t(l.title)}
          left={(p) => <List.Icon {...p} icon={l.icon} />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => router.push(l.href)}
        />
      ))}
    </ScrollView>
  );
}
