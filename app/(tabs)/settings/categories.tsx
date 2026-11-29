import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { ConfirmDeleteDialog } from '../../../src/components/ConfirmDeleteDialog';
import { DragList } from '../../../src/components/DragList';
import { useUndoDelete } from '../../../src/components/UndoSnackbar';
import { deletePlan } from '../../../src/domain/presets';
import { EditItemDialog, type ItemDraft } from '../../../src/components/EditItemDialog';
import { ManageRow } from '../../../src/components/ManageRow';
import {
  countUsage, createCategory, moveCategory, reorderCategories, restoreDefaultCategories, updateCategory, type Category,
} from '../../../src/db/repo/categories';
import type { EntryType } from '../../../src/db/schema';
import { presetName } from '../../../src/i18n';
import { useDb, useLiveCategories } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { AddFab } from '../../../src/ui/AddFab';
import { Group, Row } from '../../../src/ui/Group';
import { Segmented } from '../../../src/ui/Segmented';

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const { colors } = useT();
  const { db, userId } = useDb();
  const [type, setType] = useState<EntryType>('expense');
  const rows = useLiveCategories().filter((c) => c.type === type);
  const [editing, setEditing] = useState<{ cat: Category | null; draft: ItemDraft } | null>(null);
  const [restored, setRestored] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<{ cat: Category; name: string; entries: number; budgets: number } | null>(null);
  const { deleteWithUndo } = useUndoDelete();
  const askDelete = () => {
    const cat = editing?.cat;
    if (!cat) return;
    setEditing(null);
    setConfirm({ cat, name: presetName('category', cat), ...countUsage(db, { categoryId: cat.id }) });
  };

  const save = (d: ItemDraft) => {
    if (!editing) return;
    if (editing.cat) {
      // Only send the name when it changed: a rename replaces the translated preset name.
      const nameChanged = d.name.trim() !== presetName('category', editing.cat);
      updateCategory(db, editing.cat.id, { icon: d.icon, color: d.color!, ...(nameChanged && { name: d.name }) });
    } else {
      createCategory(db, userId, { name: d.name, type, icon: d.icon, color: d.color! });
    }
    setEditing(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('manage.categories') }} />
      <Segmented
        style={styles.seg}
        value={type}
        onValueChange={(v) => setType(v as EntryType)}
        buttons={[{ value: 'expense', label: t('add.expense'), icon: 'check' }, { value: 'income', label: t('add.income'), icon: 'check' }]}
      />
      {/* Expense and Income keep separate orders: the list re-keys per type so drag state never carries over. */}
      <DragList
        key={type}
        items={rows}
        keyOf={(c) => c.id}
        groupStyle={styles.group}
        contentContainerStyle={styles.list}
        onReorder={(from, to) => reorderCategories(db, type, from, to)}
        renderItem={(c, index, handle) => (
          <ManageRow
            name={presetName('category', c)}
            icon={c.icon}
            color={c.color}
            handle={handle}
            first={index === 0}
            last={index === rows.length - 1}
            onEdit={() => setEditing({ cat: c, draft: { name: presetName('category', c), icon: c.icon, color: c.color } })}
            onMove={(dir) => moveCategory(db, c.id, dir)}
          />
        )}
        footer={
          <Group style={styles.group}>
            <Row icon="restore" title={t('manage.restoreCategories')} onPress={() => setRestored(restoreDefaultCategories(db))} />
          </Group>
        }
      />
      <AddFab label={t('manage.new')} bottom={28} onPress={() => setEditing({ cat: null, draft: { name: '', icon: 'dots-horizontal', color: undefined } })} />
      <EditItemDialog
        title={editing?.cat ? t('manage.editCategory') : t('manage.addCategory')}
        initial={editing?.draft ?? null}
        withColor
        kind={type}
        onDelete={editing?.cat ? askDelete : undefined}
        deleteState={editing?.cat ? deletePlan(editing.cat, 'category', 0) : undefined}
        onSave={save}
        onDismiss={() => setEditing(null)}
      />
      <ConfirmDeleteDialog
        target={confirm}
        onDismiss={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) deleteWithUndo(confirm.cat.id, confirm.name, 'category');
          setConfirm(null);
        }}
      />
      <Snackbar visible={restored !== null} onDismiss={() => setRestored(null)} duration={3000}>
        {t('manage.restored', { count: restored ?? 0 })}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  seg: { marginHorizontal: 16, marginTop: 4, marginBottom: 8 },
  group: { marginTop: 4 },
  list: { paddingBottom: 110 },
});
