import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';
import { useDialogFrame } from '../ui/keyboard';
import { DialogBody } from '../ui/DialogBody';
import { Button, Dialog, HelperText, Portal, Text } from 'react-native-paper';
import { deleteAllMyData, wipeLocal } from '../auth/accountActions';
import { googleSignOut } from '../auth/googleClient';
import { resetIdentity } from '../auth/identity';
import { secureStore } from '../auth/secureStore';
import { useDb } from '../state/DbProvider';
import { deleteRemoteAccount } from '../sync/remote';
import { askSignIn } from '../sync/useSync';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { Field, Group, Row } from '../ui/Group';

/** Settings → "Delete all my data": typed confirmation, server first, then device wipe + fresh start. */
export function DeleteDataSection() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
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
        await googleSignOut();
      }),
    });
    if (!res.ok) {
      setBusy(false);
      if (res.reason === 'signedOut') {
        close();
        return askSignIn(true);
      }
      setError(t(`account.${res.reason}`));
    }
  };

  return (
    <Group title={t('account.title')}>
      <Row danger icon="trash-can-outline" title={t('account.delete')} subtitle={t('account.deleteHint')} onPress={() => setOpen(true)} />
      <Portal>
        <Dialog visible={open} onDismiss={busy ? undefined : close} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
          <Dialog.Title>{t('account.delete')}</Dialog.Title>
          <DialogBody>
            <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>{t('account.deleteBody')}</Text>
            <Field
              style={styles.gap}
              label={t('account.typeToConfirm', { word })}
              value={typed}
              onChangeText={setTyped}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <View style={[styles.note, { backgroundColor: `${colors.expense}1A` }]}>
              <MaterialCommunityIcons name="wifi" size={18} color={colors.expense} />
              <Text style={{ flex: 1, color: colors.expense, fontFamily: font.medium, fontSize: 13 }}>{t('account.needsInternet')}</Text>
            </View>
            {error && <HelperText type="error">{error}</HelperText>}
          </DialogBody>
          <Dialog.Actions>
            <Button onPress={close} disabled={busy}>{t('common.cancel')}</Button>
            <Button textColor={colors.expense} disabled={typed.trim() !== word || busy} onPress={run}>
              {t('account.confirm')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Group>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
  gap: { marginTop: 16 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, marginTop: 16 },
});
