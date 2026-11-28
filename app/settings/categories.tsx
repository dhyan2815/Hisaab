import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { Avatar, FAB, IconButton, List, SegmentedButtons, useTheme } from 'react-native-paper';
import { EditItemDialog, type ItemDraft } from '../../src/components/EditItemDialog';
import {
  createCategory, moveCategory, setCategoryHidden, updateCategory, type Category,
} from '../../src/db/repo/categories';
import type { EntryType } from '../../src/db/schema';
import { presetName } from '../../src/i18n';
import { useDb, useLiveCategories } from '../../src/state/DbProvider';

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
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
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: t('manage.categories') }} />
      <SegmentedButtons
        style={styles.seg}
        value={type}
        onValueChange={(v) => setType(v as EntryType)}
        buttons={[{ value: 'expense', label: t('add.expense') }, { value: 'income', label: t('add.income') }]}
      />
      {/* ponytail: FlatList, a user's category list stays well under 30 rows */}
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: c, index }) => (
          <List.Item
            title={presetName('category', c)}
            titleStyle={c.hidden ? { color: theme.colors.onSurfaceDisabled } : undefined}
            description={c.hidden ? t('manage.hidden') : undefined}
            onPress={() => setEditing({ cat: c, draft: { name: presetName('category', c), icon: c.icon, color: c.color } })}
            left={() => <Avatar.Icon size={40} icon={c.icon} color="#fff" style={{ backgroundColor: c.color, opacity: c.hidden ? 0.4 : 1 }} />}
            right={() => (
              <View style={styles.actions}>
                <IconButton icon="arrow-up" disabled={index === 0} accessibilityLabel={t('manage.moveUp')} onPress={() => moveCategory(db, c.id, -1)} />
                <IconButton icon="arrow-down" disabled={index === rows.length - 1} accessibilityLabel={t('manage.moveDown')} onPress={() => moveCategory(db, c.id, 1)} />
                <IconButton
                  icon={c.hidden ? 'eye-off-outline' : 'eye-outline'}
                  accessibilityLabel={c.hidden ? t('manage.show') : t('manage.hide')}
                  onPress={() => setCategoryHidden(db, c.id, !c.hidden)}
                />
              </View>
            )}
          />
        )}
      />
      <FAB
        icon="plus"
        style={styles.fab}
        accessibilityLabel={t('manage.addCategory')}
        onPress={() => setEditing({ cat: null, draft: { name: '', icon: 'dots-horizontal', color: undefined } })}
      />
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
  seg: { margin: 12 },
  list: { paddingBottom: 96 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  fab: { position: 'absolute', right: 16, bottom: 24 },
});
