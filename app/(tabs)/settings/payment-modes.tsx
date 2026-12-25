import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { DragList } from '../../../src/components/DragList';
import { ManageRow } from '../../../src/components/ManageRow';
import { usePaymentModeEditor } from '../../../src/components/PaymentModeEditor';
import {
  movePaymentMode, reorderPaymentModes, restoreDefaultPaymentModes,
} from '../../../src/db/repo/paymentModes';
import { presetName } from '../../../src/i18n';
import { useDb, useLivePaymentModes } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { AddFab, FAB_SPACE } from '../../../src/ui/AddFab';
import { useTabBarSpace } from '../../../src/ui/barScroll';
import { Group, Row } from '../../../src/ui/Group';

export default function PaymentModesScreen() {
  const { t } = useTranslation();
  const { colors } = useT();
  const space = useTabBarSpace();
  const { db } = useDb();
  const rows = useLivePaymentModes();
  const [restored, setRestored] = useState<number | null>(null);
  const { add, edit, dialogs } = usePaymentModeEditor();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <DragList
        items={rows}
        keyOf={(m) => m.id}
        groupStyle={styles.group}
        contentContainerStyle={{ paddingBottom: space + FAB_SPACE }}
        onReorder={(from, to) => reorderPaymentModes(db, from, to)}
        renderItem={(m, index, handle) => (
          <ManageRow
            name={presetName('paymentMode', m)}
            icon={m.icon}
            handle={handle}
            first={index === 0}
            last={index === rows.length - 1}
            onEdit={() => edit(m)}
            onMove={(dir) => movePaymentMode(db, m.id, dir)}
          />
        )}
        footer={
          <Group style={styles.group}>
            <Row icon="restore" title={t('manage.restoreModes')} onPress={() => setRestored(restoreDefaultPaymentModes(db))} />
          </Group>
        }
      />
      <AddFab label={t('manage.new')} onPress={add} />
      {dialogs}
      <Snackbar wrapperStyle={{ bottom: space, paddingBottom: 0 }} visible={restored !== null} onDismiss={() => setRestored(null)} duration={3000}>
        {t('manage.restored', { count: restored ?? 0 })}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  group: { marginTop: 4 },
});
