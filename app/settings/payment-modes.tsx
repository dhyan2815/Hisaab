import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { FAB, IconButton, List, useTheme } from 'react-native-paper';
import { EditItemDialog, type ItemDraft } from '../../src/components/EditItemDialog';
import {
  createPaymentMode, movePaymentMode, setPaymentModeHidden, updatePaymentMode, type PaymentMode,
} from '../../src/db/repo/paymentModes';
import { presetName } from '../../src/i18n';
import { useDb, useLivePaymentModes } from '../../src/state/DbProvider';

export default function PaymentModesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db, userId } = useDb();
  const rows = useLivePaymentModes();
  const [editing, setEditing] = useState<{ mode: PaymentMode | null; draft: ItemDraft } | null>(null);

  const save = (d: ItemDraft) => {
    if (!editing) return;
    if (editing.mode) {
      const nameChanged = d.name.trim() !== presetName('paymentMode', editing.mode);
      updatePaymentMode(db, editing.mode.id, { icon: d.icon, ...(nameChanged && { name: d.name }) });
    } else {
      createPaymentMode(db, userId, { name: d.name, icon: d.icon });
    }
    setEditing(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: t('manage.paymentModes') }} />
      {/* ponytail: FlatList, payment modes stay well under 30 rows */}
      <FlatList
        data={rows}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: m, index }) => (
          <List.Item
            title={presetName('paymentMode', m)}
            titleStyle={m.hidden ? { color: theme.colors.onSurfaceDisabled } : undefined}
            description={m.hidden ? t('manage.hidden') : undefined}
            onPress={() => setEditing({ mode: m, draft: { name: presetName('paymentMode', m), icon: m.icon } })}
            left={(p) => <List.Icon {...p} icon={m.icon} />}
            right={() => (
              <View style={styles.actions}>
                <IconButton icon="arrow-up" disabled={index === 0} accessibilityLabel={t('manage.moveUp')} onPress={() => movePaymentMode(db, m.id, -1)} />
                <IconButton icon="arrow-down" disabled={index === rows.length - 1} accessibilityLabel={t('manage.moveDown')} onPress={() => movePaymentMode(db, m.id, 1)} />
                <IconButton
                  icon={m.hidden ? 'eye-off-outline' : 'eye-outline'}
                  accessibilityLabel={m.hidden ? t('manage.show') : t('manage.hide')}
                  onPress={() => setPaymentModeHidden(db, m.id, !m.hidden)}
                />
              </View>
            )}
          />
        )}
      />
      <FAB
        icon="plus"
        style={styles.fab}
        accessibilityLabel={t('manage.addPaymentMode')}
        onPress={() => setEditing({ mode: null, draft: { name: '', icon: 'wallet' } })}
      />
      <EditItemDialog
        title={editing?.mode ? t('manage.editPaymentMode') : t('manage.addPaymentMode')}
        initial={editing?.draft ?? null}
        withColor={false}
        onSave={save}
        onDismiss={() => setEditing(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { paddingBottom: 96 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  fab: { position: 'absolute', right: 16, bottom: 24 },
});
