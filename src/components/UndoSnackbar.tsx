import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import Animated, { cancelAnimation, FadeIn, FadeOut, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { restoreEntry, softDeleteEntry } from '../db/repo/entries';
import { restoreTransfer, softDeleteTransfer } from '../db/repo/transfers';
import { deleteCategory, restoreCategory } from '../db/repo/categories';
import { deletePaymentMode, restorePaymentMode } from '../db/repo/paymentModes';
import { afterEntryWrite } from '../events/afterEntryWrite';
import { useDb } from '../state/DbProvider';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';

const UNDO_MS = 5000;
/** Clears the tab bar and the Add pill (S15). */
const ABOVE_TABS = 100;

/** What a soft delete hit: an entry, or a transfer between pots (#19). */
export type Deletable = 'entry' | 'transfer' | 'category' | 'paymentMode';

const UndoContext = createContext<{ deleteWithUndo: (id: string, what?: string, kind?: Deletable) => void } | null>(null);

export function useUndoDelete() {
  const ctx = useContext(UndoContext);
  if (!ctx) throw new Error('useUndoDelete outside UndoDeleteProvider');
  return ctx;
}

/** Soft-deletes at once and offers Undo for 5 s. Lives above the Add sheet so it outlives it. */
export function UndoDeleteProvider({ children }: { children: ReactNode }) {
  const { db } = useDb();
  const [deleted, setDeleted] = useState<{ id: string; what?: string; kind: Deletable; budgetIds?: string[] } | null>(null);

  const deleteWithUndo = useCallback((id: string, what?: string, kind: Deletable = 'entry') => {
    let budgetIds: string[] | undefined;
    if (kind === 'category') budgetIds = deleteCategory(db, id).budgetIds; // its budget goes too; Undo restores both
    else if (kind === 'paymentMode') deletePaymentMode(db, id);
    else (kind === 'transfer' ? softDeleteTransfer : softDeleteEntry)(db, id);
    haptic('medium');
    setDeleted({ id, what, kind, budgetIds });
    void afterEntryWrite(db);
  }, [db]);

  const undo = useCallback(() => {
    if (!deleted) return;
    if (deleted.kind === 'category') restoreCategory(db, deleted.id, deleted.budgetIds);
    else if (deleted.kind === 'paymentMode') restorePaymentMode(db, deleted.id);
    else (deleted.kind === 'transfer' ? restoreTransfer : restoreEntry)(db, deleted.id);
    setDeleted(null);
    void afterEntryWrite(db);
  }, [db, deleted]);

  const dismiss = useCallback(() => setDeleted(null), []);
  const ctx = useMemo(() => ({ deleteWithUndo }), [deleteWithUndo]);

  return (
    <UndoContext.Provider value={ctx}>
      {children}
      {/* key: a second delete within 5 s gets its own fresh timer and Undo target. */}
      {deleted && <UndoBar key={deleted.id} what={deleted.what} kind={deleted.kind} onUndo={undo} onDone={dismiss} />}
    </UndoContext.Provider>
  );
}

/** Inverse snackbar with a line that drains over the 5 s Undo window. */
function UndoBar({ what, kind, onUndo, onDone }: { what?: string; kind: Deletable; onUndo: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { reduce, duration } = useMotion();
  const insets = useSafeAreaInsets();
  const left = useSharedValue(1);
  useEffect(() => {
    if (!reduce) left.value = withTiming(0, { duration: UNDO_MS, easing: Easing.linear });
    const timer = setTimeout(onDone, UNDO_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimation(left);
    };
  }, [reduce, left, onDone]);
  const drain = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }] }));
  const head = kind === 'transfer' ? t('move.deleted') : kind === 'entry' ? t('common.entryDeleted') : t('manage.deleted');
  const label = what ? `${head} · ${what}` : head;
  return (
    <Animated.View
      entering={FadeIn.duration(duration(MOTION.fast))}
      exiting={FadeOut.duration(duration(MOTION.fast))}
      accessibilityLiveRegion="polite"
      style={[styles.bar, { bottom: insets.bottom + ABOVE_TABS - 14, backgroundColor: colors.snackbar }]}
    >
      <View style={styles.row}>
        <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.onSnackbar} />
        <Text numberOfLines={2} style={[styles.text, { color: colors.onSnackbar, fontFamily: font.medium }]}>{label}</Text>
        <Button textColor={colors.snackbarAction} labelStyle={{ fontFamily: font.bold, fontSize: 15 }} onPress={onUndo}>{t('common.undo')}</Button>
      </View>
      <View style={[styles.track, { backgroundColor: `${colors.onSnackbar}2E` }]}>
        <Animated.View style={[styles.drain, { backgroundColor: colors.snackbarAction }, drain]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 12, right: 12, borderRadius: RADIUS.button, overflow: 'hidden',
    elevation: 8, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 15, shadowOffset: { width: 0, height: 12 },
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 4, paddingVertical: 6, minHeight: 52 },
  text: { flex: 1, fontSize: 15 },
  track: { height: 3 },
  drain: { height: 3, width: '100%', transformOrigin: 'left' },
});
