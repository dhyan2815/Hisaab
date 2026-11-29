import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { DragList } from '../../../src/components/DragList';
import { EditItemDialog, type ItemDraft } from '../../../src/components/EditItemDialog';
import { ManageRow } from '../../../src/components/ManageRow';
import {
  createPaymentMode, movePaymentMode, reorderPaymentModes, restoreDefaultPaymentModes, updatePaymentMode, type PaymentMode,
} from '../../../src/db/repo/paymentModes';
import { potOf } from '../../../src/domain/pots';
import { presetName } from '../../../src/i18n';
import { useDb, useLivePaymentModes, useLiveSettings } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { AddFab } from '../../../src/ui/AddFab';
import { Group, Row } from '../../../src/ui/Group';

export default function PaymentModesScreen() {
  const { t } = useTranslation();
  const { colors } = useT();
  const { db, userId } = useDb();
  const rows = useLivePaymentModes();
  const showPot = !!useLiveSettings().potsEnabled;
  const [editing, setEditing] = useState<{ mode: PaymentMode | null; draft: ItemDraft } | null>(null);
  const [restored, setRestored] = useState<number | null>(null);

  const save = (d: ItemDraft) => {
    if (!editing) return;
    if (editing.mode) {
      const nameChanged = d.name.trim() !== presetName('paymentMode', editing.mode);
      updatePaymentMode(db, editing.mode.id, { icon: d.icon, ...(nameChanged && { name: d.name }), ...(d.pot && { pot: d.pot }) });
    } else {
      createPaymentMode(db, userId, { name: d.name, icon: d.icon, ...(d.pot && { pot: d.pot }) });
    }
    setEditing(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('manage.paymentModes') }} />
      <DragList
        items={rows}
        keyOf={(m) => m.id}
        groupStyle={styles.group}
        contentContainerStyle={styles.list}
        onReorder={(from, to) => reorderPaymentModes(db, from, to)}
        renderItem={(m, index, handle) => (
          <ManageRow
            name={presetName('paymentMode', m)}
            icon={m.icon}
            handle={handle}
            first={index === 0}
            last={index === rows.length - 1}
            onEdit={() => setEditing({ mode: m, draft: { name: presetName('paymentMode', m), icon: m.icon, pot: potOf(m) } })}
            onMove={(dir) => movePaymentMode(db, m.id, dir)}
          />
        )}
        footer={
          <Group style={styles.group}>
            <Row icon="restore" title={t('manage.restoreModes')} onPress={() => setRestored(restoreDefaultPaymentModes(db))} />
          </Group>
        }
      />
      <AddFab label={t('manage.new')} bottom={28} onPress={() => setEditing({ mode: null, draft: { name: '', icon: 'wallet' } })} />
      <EditItemDialog
        title={editing?.mode ? t('manage.editPaymentMode') : t('manage.addPaymentMode')}
        initial={editing?.draft ?? null}
        withColor={false}
        showPot={showPot}
        onSave={save}
        onDismiss={() => setEditing(null)}
      />
      <Snackbar visible={restored !== null} onDismiss={() => setRestored(null)} duration={3000}>
        {t('manage.restored', { count: restored ?? 0 })}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  group: { marginTop: 4 },
  list: { paddingBottom: 110 },
});
