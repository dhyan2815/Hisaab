import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { DialogBody } from '../ui/DialogBody';
import { useDialogFrame } from '../ui/keyboard';

/** "Delete 'Fuel'? 23 entries and 1 budget use it." (#19). A Paper dialog, never a native Alert. */
export function ConfirmDeleteDialog({ target, onConfirm, onDismiss }: {
  target: { name: string; entries: number; budgets: number } | null;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // caps the height so the buttons stay clear of the bars
  return (
    <Portal>
      <Dialog visible={!!target} onDismiss={onDismiss} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
        <Dialog.Title>{t('manage.deleteTitle', { name: target?.name ?? '' })}</Dialog.Title>
        <DialogBody>
          <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>
            {t('manage.deleteBody', { entries: target?.entries ?? 0, budgets: target?.budgets ?? 0 })}
          </Text>
        </DialogBody>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{t('common.cancel')}</Button>
          <Button textColor={colors.expense} onPress={onConfirm}>{t('manage.delete')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
