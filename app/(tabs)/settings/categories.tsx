import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { useCategoryEditor } from '../../../src/components/CategoryEditor';
import { DragList } from '../../../src/components/DragList';
import { ManageRow } from '../../../src/components/ManageRow';
import {
  moveCategory, reorderCategories, restoreDefaultCategories,
} from '../../../src/db/repo/categories';
import type { EntryType } from '../../../src/db/schema';
import { presetName } from '../../../src/i18n';
import { useDb, useLiveCategories } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { AddFab, FAB_SPACE } from '../../../src/ui/AddFab';
import { useTabBarSpace } from '../../../src/ui/barScroll';
import { Group, Row } from '../../../src/ui/Group';
import { Segmented } from '../../../src/ui/Segmented';

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const { colors } = useT();
  const space = useTabBarSpace();
  const { db } = useDb();
  const [type, setType] = useState<EntryType>('expense');
  const rows = useLiveCategories().filter((c) => c.type === type);
  const [restored, setRestored] = useState<number | null>(null);
  const editor = useCategoryEditor(type);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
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
        contentContainerStyle={{ paddingBottom: space + FAB_SPACE }}
        onReorder={(from, to) => reorderCategories(db, type, from, to)}
        renderItem={(c, index, handle) => (
          <ManageRow
            name={presetName('category', c)}
            icon={c.icon}
            color={c.color}
            handle={handle}
            first={index === 0}
            last={index === rows.length - 1}
            onEdit={() => editor.edit(c)}
            onMove={(dir) => moveCategory(db, c.id, dir)}
          />
        )}
        footer={
          <Group style={styles.group}>
            <Row icon="restore" title={t('manage.restoreCategories')} onPress={() => setRestored(restoreDefaultCategories(db))} />
          </Group>
        }
      />
      <AddFab label={t('manage.new')} onPress={editor.add} />
      {editor.dialogs}
      <Snackbar wrapperStyle={{ bottom: space, paddingBottom: 0 }} visible={restored !== null} onDismiss={() => setRestored(null)} duration={3000}>
        {t('manage.restored', { count: restored ?? 0 })}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  seg: { marginHorizontal: 16, marginTop: 4, marginBottom: 8 },
  group: { marginTop: 4 },
});
