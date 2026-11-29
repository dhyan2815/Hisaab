import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

/** "Delete 'Fuel'? 23 entries and 1 budget use it." (#19). A Paper dialog, never a native Alert. */
export function ConfirmDeleteDialog({ target, onConfirm, onDismiss }: {
  target: { name: string; entries: number; budgets: number } | null;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  return (
    <Portal>
      <Dialog visible={!!target} onDismiss={onDismiss} style={[styles.dialog, { borderColor: colors.hairline }]}>
        <Dialog.Title>{t('manage.deleteTitle', { name: target?.name ?? '' })}</Dialog.Title>
        <Dialog.Content>
          <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>
            {t('manage.deleteBody', { entries: target?.entries ?? 0, budgets: target?.budgets ?? 0 })}
          </Text>
        </Dialog.Content>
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
