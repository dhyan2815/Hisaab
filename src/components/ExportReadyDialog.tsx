import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { openExport, shareExport, type ExportFile } from '../export/share';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { DialogBody } from '../ui/DialogBody';
import { useDialogFrame } from '../ui/keyboard';

/** Lets the file be checked before it is sent: Open in the phone's viewer, or Share. */
export function ExportReadyDialog({ file, onDismiss }: { file: ExportFile | null; onDismiss: () => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // caps the height so the buttons stay clear of the bars
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => {
    setError('');
    onDismiss();
  };
  // A second tap while the viewer or share sheet is coming up would be rejected by the system.
  const run = async (action: (f: ExportFile) => Promise<void>, failed: string, after?: () => void) => {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      await action(file);
      after?.();
    } catch {
      setError(t(failed));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Portal>
      <Dialog visible={!!file} onDismiss={close} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
        <Dialog.Title>{t('export.ready')}</Dialog.Title>
        <DialogBody>
          <Text style={{ color: colors.ink, fontFamily: font.medium, fontSize: 15, lineHeight: 22 }}>{file?.name}</Text>
          {!!error && <Text accessibilityLiveRegion="polite" style={{ color: colors.expense, fontFamily: font.regular, fontSize: 13, marginTop: 8 }}>{error}</Text>}
        </DialogBody>
        <Dialog.Actions>
          {/* iOS has no open intent; its share sheet already offers a preview. */}
          {Platform.OS === 'android' && <Button disabled={busy} onPress={() => void run(openExport, 'export.noViewer')}>{t('export.open')}</Button>}
          <Button disabled={busy} onPress={() => void run(shareExport, 'export.failed', close)}>{t('export.share')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
