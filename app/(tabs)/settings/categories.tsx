import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { EditItemDialog, type ItemDraft } from '../../../src/components/EditItemDialog';
import { ManageRow } from '../../../src/components/ManageRow';
import {
  createCategory, moveCategory, setCategoryHidden, updateCategory, type Category,
} from '../../../src/db/repo/categories';
import type { EntryType } from '../../../src/db/schema';
import { presetName } from '../../../src/i18n';
import { useDb, useLiveCategories } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { AddFab } from '../../../src/ui/AddFab';
import { Group } from '../../../src/ui/Group';
import { Segmented } from '../../../src/ui/Segmented';

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const { colors } = useT();
  const { db, userId } = useDb();
  const [type, setType] = useState<EntryType>('expense');
  const rows = useLiveCategories().filter((c) => c.type === type);
  const [editing, setEditing] = useState<{ cat: Category | null; draft: ItemDraft } | null>(null);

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
      {/* ponytail: plain map, a user's category list stays well under 30 rows */}
      <ScrollView contentContainerStyle={styles.list}>
        <Group style={styles.group}>
          {rows.map((c, index) => (
            <ManageRow
              key={c.id}
              name={presetName('category', c)}
              icon={c.icon}
              color={c.color}
              hidden={!!c.hidden}
              first={index === 0}
              last={index === rows.length - 1}
              onEdit={() => setEditing({ cat: c, draft: { name: presetName('category', c), icon: c.icon, color: c.color } })}
              onMove={(dir) => moveCategory(db, c.id, dir)}
              onToggleHidden={() => setCategoryHidden(db, c.id, !c.hidden)}
            />
          ))}
        </Group>
      </ScrollView>
      <AddFab label={t('manage.new')} bottom={28} onPress={() => setEditing({ cat: null, draft: { name: '', icon: 'dots-horizontal', color: undefined } })} />
      <EditItemDialog
        title={editing?.cat ? t('manage.editCategory') : t('manage.addCategory')}
        initial={editing?.draft ?? null}
        withColor
        onSave={save}
        onDismiss={() => setEditing(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  seg: { marginHorizontal: 16, marginTop: 4, marginBottom: 8 },
  group: { marginTop: 0 },
  list: { paddingBottom: 110 },
});
