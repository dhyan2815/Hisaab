import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { countUsage } from '../db/repo/categories';
import { createPaymentMode, updatePaymentMode, type PaymentMode } from '../db/repo/paymentModes';
import { potOf } from '../domain/pots';
import { deletePlan } from '../domain/presets';
import { presetName } from '../i18n';
import { useDb, useLivePaymentModes, useLiveSettings } from '../state/DbProvider';
import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';
import { EditItemDialog, type ItemDraft } from './EditItemDialog';
import { useUndoDelete } from './UndoSnackbar';

/**
 * Add, rename and delete payment modes: the dialogs Settings and the entry sheet share. Render `dialogs`
 * somewhere in the screen. `onCreated` gets the id of a newly added mode.
 */
export function usePaymentModeEditor(onCreated?: (id: string) => void) {
  const { t } = useTranslation();
  const { db, userId } = useDb();
  const { deleteWithUndo } = useUndoDelete();
  const liveCount = useLivePaymentModes().length;
  const showPot = !!useLiveSettings().potsEnabled;
  const [editing, setEditing] = useState<{ mode: PaymentMode | null; draft: ItemDraft } | null>(null);
  const [confirm, setConfirm] = useState<{ mode: PaymentMode; name: string; entries: number; budgets: number } | null>(null);

  const add = useCallback(() => setEditing({ mode: null, draft: { name: '', icon: 'wallet' } }), []);
  const edit = useCallback(
    (mode: PaymentMode) => setEditing({ mode, draft: { name: presetName('paymentMode', mode), icon: mode.icon, pot: potOf(mode) } }),
    [],
  );

  const askDelete = () => {
    const mode = editing?.mode;
    if (!mode) return;
    setEditing(null);
    setConfirm({ mode, name: presetName('paymentMode', mode), ...countUsage(db, { paymentModeId: mode.id }) });
  };

  const save = (d: ItemDraft) => {
    if (!editing) return;
    const { mode } = editing;
    if (mode) {
      const nameChanged = d.name.trim() !== presetName('paymentMode', mode);
      updatePaymentMode(db, mode.id, { icon: d.icon, ...(nameChanged && { name: d.name }), ...(d.pot && { pot: d.pot }) });
    } else {
      const row = createPaymentMode(db, userId, { name: d.name, icon: d.icon, ...(d.pot && { pot: d.pot }) });
      onCreated?.(row.id);
    }
    setEditing(null);
  };

  const dialogs = (
    <>
      <EditItemDialog
        title={editing?.mode ? t('manage.editPaymentMode') : t('manage.addPaymentMode')}
        initial={editing?.draft ?? null}
        withColor={false}
        kind="paymentMode"
        showPot={showPot}
        onDelete={editing?.mode ? askDelete : undefined}
        deleteState={editing?.mode ? deletePlan(editing.mode, 'paymentMode', liveCount) : undefined}
        onSave={save}
        onDismiss={() => setEditing(null)}
      />
      <ConfirmDeleteDialog
        target={confirm}
        onDismiss={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) deleteWithUndo(confirm.mode.id, confirm.name, 'paymentMode');
          setConfirm(null);
        }}
      />
    </>
  );

  return { add, edit, dialogs };
}
