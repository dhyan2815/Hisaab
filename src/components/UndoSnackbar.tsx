import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Snackbar } from 'react-native-paper';
import { restoreEntry, softDeleteEntry } from '../db/repo/entries';
import { afterEntryWrite } from '../events/afterEntryWrite';
import { useDb } from '../state/DbProvider';
import { haptic } from '../ui/haptics';

const UNDO_MS = 5000;

const UndoContext = createContext<{ deleteWithUndo: (id: string) => void } | null>(null);

export function useUndoDelete() {
  const ctx = useContext(UndoContext);
  if (!ctx) throw new Error('useUndoDelete outside UndoDeleteProvider');
  return ctx;
}

/** Soft-deletes at once and offers Undo for 5 s. Lives above the Add sheet so it outlives it. */
export function UndoDeleteProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { db } = useDb();
  const [deletedId, setDeletedId] = useState<string | null>(null);

  const deleteWithUndo = useCallback((id: string) => {
    softDeleteEntry(db, id);
    haptic('medium');
    setDeletedId(id);
    void afterEntryWrite(db);
  }, [db]);

  const undo = useCallback(() => {
    if (!deletedId) return;
    restoreEntry(db, deletedId);
    setDeletedId(null);
    void afterEntryWrite(db);
  }, [db, deletedId]);

  const ctx = useMemo(() => ({ deleteWithUndo }), [deleteWithUndo]);

  return (
    <UndoContext.Provider value={ctx}>
      {children}
      {/* key: a second delete within 5 s gets its own fresh timer and Undo target. */}
      <Snackbar
        key={deletedId ?? 'none'}
        visible={!!deletedId}
        duration={UNDO_MS}
        onDismiss={() => setDeletedId(null)}
        action={{ label: t('common.undo'), onPress: undo }}
      >
        {t('common.entryDeleted')}
      </Snackbar>
    </UndoContext.Provider>
  );
}
