import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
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
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={[styles.dialog, { borderColor: colors.hairline }]}>
        {visible && <Steps initial={initial} onSave={onSave} onDismiss={onDismiss} />}
      </Dialog>
    </Portal>
  );
}

function Steps({ initial, onSave, onDismiss }: { initial: PotOpenings; onSave: (o: PotOpenings) => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  const [online, setOnline] = useState<{ paise: number; date: string } | null>(null);
  return (
    <>
      <Dialog.Title>{t('pots.setupTitle')}</Dialog.Title>
      <Dialog.Content>
        {online === null ? (
          <BalanceForm
            key="online"
            label={t('pots.onlineToday')}
            initialPaise={initial.onlineOpeningPaise}
            initialDate={initial.onlineStartDate}
            saveLabel={t('pots.next')}
            onCancel={onDismiss}
            onSave={(paise, date) => setOnline({ paise, date })}
          />
        ) : (
          <BalanceForm
            key="cash"
            label={t('pots.cashToday')}
            initialPaise={initial.cashOpeningPaise}
            initialDate={initial.cashStartDate}
            saveLabel={t('common.save')}
            onCancel={() => setOnline(null)}
            onSave={(paise, date) => onSave({
              onlineOpeningPaise: online.paise, onlineStartDate: online.date, cashOpeningPaise: paise, cashStartDate: date,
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
