import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { countUsage, saveCategory, type Category } from '../db/repo/categories';
import type { EntryType } from '../db/schema';
import { deletePlan } from '../domain/presets';
import { presetName } from '../i18n';
import { useDb } from '../state/DbProvider';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { EditItemDialog, type ItemDraft } from './EditItemDialog';
import { useUndoDelete } from './UndoSnackbar';

/**
 * Add, rename and delete categories of `type`: the dialogs Settings and the entry sheet share. Render
 * `dialogs` somewhere in the screen. `onCreated` gets the id of a newly added category.
 */
export function useCategoryEditor(type: EntryType, onCreated?: (id: string) => void) {
  const { t } = useTranslation();
  const { db, userId } = useDb();
  const { deleteWithUndo } = useUndoDelete();
  const [editing, setEditing] = useState<{ cat: Category | null; draft: ItemDraft } | null>(null);
  const [confirm, setConfirm] = useState<{ cat: Category; name: string; entries: number; budgets: number } | null>(null);

  const add = useCallback(() => setEditing({ cat: null, draft: { name: '', icon: 'dots-horizontal', color: undefined } }), []);
  const edit = useCallback(
    (cat: Category) => setEditing({ cat, draft: { name: presetName('category', cat), icon: cat.icon, color: cat.color } }),
    [],
  );

  const askDelete = () => {
    const cat = editing?.cat;
    if (!cat) return;
    setEditing(null);
    setConfirm({ cat, name: presetName('category', cat), ...countUsage(db, { categoryId: cat.id }) });
  };

  const save = (d: ItemDraft) => {
    if (!editing) return;
    const { cat, draft } = editing;
    const row = saveCategory(db, userId, type, cat, { name: d.name, icon: d.icon, color: d.color! }, draft.name);
    setEditing(null);
    if (!cat) onCreated?.(row.id);
  };

  const dialogs = (
    <>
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
    </>
  );

  return { add, edit, dialogs };
}
