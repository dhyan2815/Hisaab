import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { useKeyboardInset } from '../ui/keyboard';
import { Dialog, Portal } from 'react-native-paper';
import type { PotOpenings } from '../domain/balance';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { BalanceForm } from './BalanceForm';

/**
 * "Set up cash & online" (#19): two steps, Online then Cash, each an amount + its own start date.
 * One keypad on screen at a time; all four values are saved together on the last step.
 */
export function PotSetupDialog({ visible, initial, onSave, onDismiss }: {
  visible: boolean; initial: PotOpenings; onSave: (o: PotOpenings) => void; onDismiss: () => void;
}) {
  const { colors } = useT();
  const kb = useKeyboardInset(); // lift above the keyboard (edge-to-edge)
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={[styles.dialog, { marginBottom: kb, borderColor: colors.hairline }]}>
        {visible && <Steps initial={initial} onSave={onSave} onDismiss={onDismiss} />}
      </Dialog>
    </Portal>
  );
}

function Steps({ initial, onSave, onDismiss }: { initial: PotOpenings; onSave: (o: PotOpenings) => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  const [online, setOnline] = useState<{ rupees: number; date: string } | null>(null);
  return (
    <>
      <Dialog.Title>{t('pots.setupTitle')}</Dialog.Title>
      <Dialog.Content>
        {online === null ? (
          <BalanceForm
            key="online"
            label={t('pots.onlineToday')}
            initialRupees={initial.onlineOpeningRupees}
            initialDate={initial.onlineStartDate}
            saveLabel={t('pots.next')}
            onCancel={onDismiss}
            onSave={(rupees, date) => setOnline({ rupees, date })}
          />
        ) : (
          <BalanceForm
            key="cash"
            label={t('pots.cashToday')}
            initialRupees={initial.cashOpeningRupees}
            initialDate={initial.cashStartDate}
            saveLabel={t('common.save')}
            onCancel={() => setOnline(null)}
            onSave={(rupees, date) => onSave({
              onlineOpeningRupees: online.rupees, onlineStartDate: online.date, cashOpeningRupees: rupees, cashStartDate: date,
            })}
          />
        )}
      </Dialog.Content>
    </>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
