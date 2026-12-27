import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { useDialogFrame } from '../ui/keyboard';
import { Button, Dialog, HelperText, Portal, Text } from 'react-native-paper';
import { signOut, wipeLocal } from '../auth/accountActions';
import { API_URL, signInEnabled } from '../auth/config';
import { googleSignOut } from '../auth/googleClient';
import { resetIdentity } from '../auth/identity';
import { secureStore } from '../auth/secureStore';
import { saveProfile } from '../db/repo/profile';
import { isEmail, isName, NAME_MAX, phoneDigits, toPhone } from '../lib/profile';
import { useDb, useLiveProfile } from '../state/DbProvider';
import { cancelRemoteToken, httpRemote } from '../sync/remote';
import { hasUnsyncedChanges, syncOnce } from '../sync/sync';
import { askSignIn } from '../sync/useSync';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { Field, Group, Row } from '../ui/Group';

type Edit = 'name' | 'email' | 'phone';

/** Settings → Account (#16): name, email, phone (each editable) and Sign out. Only when signed in. The page's own title names it. */
export function AccountSection() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
  const { db, userId, identity, restart } = useDb();
  const p = useLiveProfile();
  const [edit, setEdit] = useState<Edit | null>(null);
  const [value, setValue] = useState('');
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!signInEnabled || !identity.linked) return null;

  const open = (k: Edit) => {
    setValue(k === 'phone' ? phoneDigits(p?.phone ?? null) : (p?.[k] ?? ''));
    setEdit(k);
  };
  // Phone: empty clears it (optional); otherwise exactly 10 digits.
  const valid = edit === 'name' ? isName(value) : edit === 'email' ? isEmail(value) : value === '' || !!toPhone(value);
  const saveEdit = () => {
    if (!edit) return;
    saveProfile(db, userId, edit === 'phone' ? { phone: value ? toPhone(value) : null } : { [edit]: value });
    setEdit(null);
  };

  const runSignOut = async () => {
    setBusy(true);
    setError(null);
    const res = await signOut({
      isOnline: async () => (await NetInfo.fetch()).isConnected !== false,
      unsynced: () => hasUnsyncedChanges(db),
      flush: async () => { await syncOnce(db, httpRemote(API_URL!, identity)); }, // throws unless the backup lands
      wipeAndForget: () => restart(async () => {
        await wipeLocal(db, () => Notifications.cancelAllScheduledNotificationsAsync());
        await resetIdentity(secureStore);
        await googleSignOut();
      }),
      cancelToken: () => cancelRemoteToken(API_URL!, identity),
    });
    if (!res.ok) {
      setBusy(false);
      if (res.reason === 'signedOut') {
        setConfirmOut(false);
        return askSignIn(true);
      }
      setError(
        res.reason === 'offline' ? t('account.unsyncedBlock', { count: res.unsynced }) : t('profile.signOutFailed'),
      );
    }
  };

  const label = { name: t('profile.nameLabel'), email: t('profile.emailLabel'), phone: t('profile.phoneLabel') };
  const invalid = { name: t('profile.invalidName'), email: t('profile.invalidEmail'), phone: t('profile.invalidPhone') };
  return (
    <Group>
      <Row icon="account-outline" title={label.name} subtitle={p?.name ?? undefined} onPress={() => open('name')} />
      <Row icon="email-outline" title={label.email} subtitle={p?.email ?? undefined} onPress={() => open('email')} />
      <Row icon="phone-outline" title={label.phone} subtitle={p?.phone ? `+91 ${phoneDigits(p.phone)}` : t('profile.add')} onPress={() => open('phone')} />
      <Row icon="logout" title={t('profile.signOut')} subtitle={t('profile.signOutHint')} chevron={false} onPress={() => setConfirmOut(true)} />
      <Portal>
        <Dialog visible={!!edit} onDismiss={() => setEdit(null)} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
          <Dialog.Title>{edit && label[edit]}</Dialog.Title>
          <Dialog.Content>
            <Field
              value={value}
              onChangeText={(v) => setValue(edit === 'phone' ? v.replace(/\D/g, '').slice(0, 10) : v)}
              prefix={edit === 'phone' ? '+91' : undefined}
              keyboardType={edit === 'phone' ? 'number-pad' : edit === 'email' ? 'email-address' : 'default'}
              autoCapitalize={edit === 'name' ? 'words' : 'none'}
              maxLength={edit === 'phone' ? 10 : edit === 'name' ? NAME_MAX : 254}
              accessibilityLabel={edit ? label[edit] : undefined}
              error={!valid && value.length > 0}
              autoFocus
            />
            {edit && !valid && value.length > 0 && <HelperText type="error">{invalid[edit]}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEdit(null)}>{t('common.cancel')}</Button>
            <Button disabled={!valid} onPress={saveEdit}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog visible={confirmOut} onDismiss={busy ? undefined : () => setConfirmOut(false)} style={[styles.dialog, { borderColor: colors.hairline }]}>
          <Dialog.Title>{t('profile.signOut')}</Dialog.Title>
          <Dialog.Content>
            <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>{t('profile.signOutBody')}</Text>
            {error && <HelperText type="error">{error}</HelperText>}
          </Dialog.Content>
          <Dialog.Actions>
            <Button disabled={busy} onPress={() => { setConfirmOut(false); setError(null); }}>{t('common.cancel')}</Button>
            <Button loading={busy} disabled={busy} onPress={runSignOut}>{t('profile.signOut')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Group>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
