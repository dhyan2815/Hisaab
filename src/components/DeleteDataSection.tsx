import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, HelperText, List, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import { deleteAllMyData, wipeLocal } from '../auth/accountActions';
import { resetIdentity } from '../auth/identity';
import { secureStore } from '../auth/secureStore';
import { useDb } from '../state/DbProvider';
import { deleteRemoteAccount } from '../sync/remote';

/** Settings → "Delete all my data": typed confirmation, server first, then device wipe + fresh start. */
export function DeleteDataSection() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db, identity, restart } = useDb();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const api = process.env.EXPO_PUBLIC_API_URL;
  const word = t('account.confirmWord');

  const close = () => {
    setOpen(false);
    setTyped('');
    setError(null);
  };
  const run = async () => {
    setBusy(true);
    setError(null);
    const res = await deleteAllMyData({
      isOnline: async () => (await NetInfo.fetch()).isConnected !== false,
      deleteRemote: () => (api ? deleteRemoteAccount(api, identity) : Promise.resolve()), // no API configured: nothing in the cloud
      // Behind the splash, so no screen renders with its rows gone.
      wipeAndForget: () => restart(async () => {
        await wipeLocal(db, () => Notifications.cancelAllScheduledNotificationsAsync());
        await resetIdentity(secureStore);
      }),
    });
    if (!res.ok) {
      setBusy(false);
      setError(t(`account.${res.reason}`));
    }
  };

  return (
    <List.Section title={t('account.title')}>
      <List.Item
        title={t('account.delete')}
        titleStyle={{ color: theme.colors.error }}
        left={(p) => <List.Icon {...p} color={theme.colors.error} icon="delete-forever-outline" />}
        onPress={() => setOpen(true)}
      />
      <Portal>
        <Dialog visible={open} onDismiss={busy ? undefined : close}>
          <Dialog.Title>{t('account.delete')}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t('account.deleteBody')}</Text>
            <TextInput
              mode="outlined"
              label={t('account.typeToConfirm', { word })}
              value={typed}
              onChangeText={setTyped}
              autoCapitalize="characters"
              autoCorrect={false}
              style={{ marginTop: 16 }}
            />
            {error && <HelperText type="error">{error}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={close} disabled={busy}>{t('common.cancel')}</Button>
            <Button textColor={theme.colors.error} disabled={typed.trim() !== word || busy} onPress={run}>
              {t('account.confirm')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </List.Section>
  );
}
