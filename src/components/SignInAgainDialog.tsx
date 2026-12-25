import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Button, Dialog, HelperText, Portal, Text } from 'react-native-paper';
import { signIn } from '../auth/signIn';
import { useDb } from '../state/DbProvider';
import { hasUnsyncedChanges } from '../sync/sync';
import { askSignIn, useSync } from '../sync/useSync';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { DialogBody } from '../ui/DialogBody';
import { useDialogFrame } from '../ui/keyboard';

/** Another phone took over the account while changes were waiting on this one: sign in again to save them. */
export function SignInAgainDialog() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // caps the height so the buttons stay clear of the bars
  const ctx = useDb();
  const visible = useSync().askSignIn;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  /** Set while asking about a different Google account; called with the answer. */
  const [other, setOther] = useState<{ answer: (go: boolean) => void } | null>(null);
  const count = visible ? hasUnsyncedChanges(ctx.db) : 0;

  const run = async () => {
    setBusy(true);
    setError(false);
    try {
      // On success the app restarts and this dialog goes with it.
      await signIn(ctx, () => new Promise<boolean>((answer) => setOther({ answer })));
    } catch (e) {
      console.warn('sign-in again failed', e);
      setError(true);
    }
    setOther(null);
    setBusy(false);
  };
  const later = () => {
    setError(false);
    askSignIn(false);
  };

  return (
    <Portal>
      <Dialog visible={visible} dismissable={!busy} onDismiss={later} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
        <Dialog.Title>{t(other ? 'signInAgain.otherTitle' : 'signInAgain.title')}</Dialog.Title>
        <DialogBody>
          <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>
            {t(other ? 'signInAgain.otherBody' : 'signInAgain.body', { count })}
          </Text>
          {error && <HelperText type="error">{t('signIn.failed')}</HelperText>}
        </DialogBody>
        {other ? (
          <Dialog.Actions>
            <Button onPress={() => other.answer(false)}>{t('common.cancel')}</Button>
            <Button textColor={colors.expense} onPress={() => other.answer(true)}>{t('signInAgain.otherConfirm')}</Button>
          </Dialog.Actions>
        ) : (
          <Dialog.Actions>
            <Button disabled={busy} onPress={later}>{t('signInAgain.later')}</Button>
            <Button loading={busy} disabled={busy} onPress={run}>{t('signIn.google')}</Button>
          </Dialog.Actions>
        )}
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
