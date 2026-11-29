import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useT } from '../src/theme/theme';
import { ActionButton } from '../src/ui/ActionButton';
import { LedgerEmpty } from '../src/ui/LedgerEmpty';

/** S32: an unknown link. */
export default function NotFoundScreen() {
  const { t } = useTranslation();
  const { colors } = useT();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: '' }} />
      <LedgerEmpty title={t('notFound.title')} hint={t('notFound.hint')} />
      <ActionButton icon="home-outline" style={styles.btn} onPress={() => router.replace('/')}>{t('notFound.home')}</ActionButton>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', paddingBottom: 80 },
  btn: { alignSelf: 'center', marginTop: 24, minWidth: 180 },
});
