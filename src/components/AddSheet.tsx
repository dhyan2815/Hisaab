import {
  BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, BottomSheetTextInput,
  useBottomSheetModal, useBottomSheetSpringConfigs, useBottomSheetTimingConfigs, type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { IconButton, Text } from 'react-native-paper';
import { createEntry, lastEntry, NOTE_MAX, updateEntry, type EntryInput } from '../db/repo/entries';
import { createFavorite, entryFromFavorite } from '../db/repo/favorites';
import type { Entry, EntryType } from '../db/schema';
import { afterEntryWrite } from '../events/afterEntryWrite';
import { presetName } from '../i18n';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../lib/dates';
import { formatINR, groupInput, paiseToInput, parseRupeesToPaise } from '../lib/money';
import { topCategories, usageCounts, RANK_DAYS } from '../domain/categoryRank';
import { addDays } from '../lib/dates';
import { defaultModeId, pickableIds, usableFavorites } from '../domain/presets';
import { useDb, useLiveCategoriesWithDeleted, useLiveEntries, useLiveFavorites, useLivePaymentModesWithDeleted } from '../state/DbProvider';
import { useISTToday } from '../state/useISTToday';
import { Pill } from '../ui/Pill';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { ActionButton } from '../ui/ActionButton';
import { Segmented } from '../ui/Segmented';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';
import { DateTimeButton } from './DateTimeButton';
import { Keypad } from './AmountKeypad';
import { CategoryPicker } from './CategoryPicker';
import { IstTimePicker } from './IstPickers';
import { keypadReducer, type KeypadKey } from './keypad';
import { useUndoDelete } from './UndoSnackbar';

export type AddSheetInitial = Partial<EntryInput> & { id?: string; createdAt?: string };

/** Opens an existing entry in edit mode. */
export const editInitial = (e: Entry): AddSheetInitial => ({
  id: e.id, type: e.type, amountPaise: e.amountPaise, occurredAt: new Date(e.occurredAt),
  categoryId: e.categoryId, paymentModeId: e.paymentModeId, note: e.note, createdAt: e.createdAt,
});

const AddSheetContext = createContext<{ openAddSheet: (initial?: AddSheetInitial) => void } | null>(null);

export function useAddSheet() {
  const ctx = useContext(AddSheetContext);
  if (!ctx) throw new Error('useAddSheet outside AddSheetProvider');
  return ctx;
}

/** Owns the single Add/Edit sheet; anything (tab +, Home, Day detail, widget link) can open it. */
export function AddSheetProvider({ children }: { children: ReactNode }) {
  const ref = useRef<BottomSheetModal>(null);
  const [initial, setInitial] = useState<AddSheetInitial>({});
  const [openCount, setOpenCount] = useState(0);
  const { colors } = useT();
  const { reduce } = useMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // M01: critically damped spring (700 / 1.0); reduce motion → no animation.
  const spring = useBottomSheetSpringConfigs(MOTION.spring);
  const instant = useBottomSheetTimingConfigs({ duration: 0 });
  const animationConfigs = reduce ? instant : spring;

  const openAddSheet = useCallback((init: AddSheetInitial = {}) => {
    setInitial(init);
    setOpenCount((n) => n + 1); // fresh form state per open
    ref.current?.present();
  }, []);
  const close = useCallback(() => ref.current?.dismiss(), []);
  // Android Back closes the top-most sheet (the "More" picker first, then this one) instead of navigating.
  const [open, setOpen] = useState(false);
  const { dismiss } = useBottomSheetModal();
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => dismiss());
    return () => sub.remove();
  }, [open, dismiss]);
  const ctx = useMemo(() => ({ openAddSheet }), [openAddSheet]);

  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );

  return (
    <AddSheetContext.Provider value={ctx}>
      {children}
      <BottomSheetModal
        ref={ref}
        // Hugs its content, never taller than the screen below the status bar; extra content scrolls.
        maxDynamicContentSize={height - insets.top}
        enablePanDownToClose
        onChange={(i) => setOpen(i >= 0)}
        onDismiss={() => setOpen(false)}
        animationConfigs={animationConfigs}
        backdropComponent={backdrop}
        backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
        handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
      >
        <AddForm key={openCount} initial={initial} onDone={close} />
      </BottomSheetModal>
    </AddSheetContext.Provider>
  );
}

function AddForm({ initial, onDone }: { initial: AddSheetInitial; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { bottom } = useSafeAreaInsets();
  const { db, userId } = useDb();
  // With deleted rows, so editing an old entry keeps its (deleted) category and mode selected (#19).
  const allCats = useLiveCategoriesWithDeleted();
  const modes = useLivePaymentModesWithDeleted();
  const allFavs = useLiveFavorites();
  const { deleteWithUndo } = useUndoDelete();
  const editing = !!initial.id;
  const [last] = useState(() => (editing ? null : lastEntry(db)));

  const [type, setType] = useState<EntryType>(initial.type ?? 'expense');
  const [amount, setAmount] = useState(initial.amountPaise ? paiseToInput(initial.amountPaise) : '');
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [modeId, setModeId] = useState(
    () => initial.paymentModeId ?? last?.paymentModeId,
  );
  const [note, setNote] = useState(initial.note ?? '');
  const [occurredAt, setOccurredAt] = useState(initial.occurredAt ?? new Date());
  const [picker, setPicker] = useState<'time' | null>(null);
  const [favSaved, setFavSaved] = useState(false);

  /** Favorite / Repeat last only pre-fill the form; the user still taps Save. */
  const prefill = (p: EntryInput) => {
    setType(p.type);
    setAmount(paiseToInput(p.amountPaise));
    setCategoryId(p.categoryId);
    setModeId(p.paymentModeId);
    setNote(p.note ?? '');
    setOccurredAt(p.occurredAt);
    haptic('selection');
  };

  // Deleted rows stay selectable only for the entry being edited, so saving never silently re-files it.
  const cats = pickableIds(allCats, initial.categoryId).filter((c) => c.type === type);
  const visibleModes = pickableIds(modes, initial.paymentModeId);
  const selectedCat = cats.some((c) => c.id === categoryId) ? categoryId : cats[0]?.id;
  const selectedMode = defaultModeId(modeId, visibleModes);
  const liveCatIds = new Set(allCats.filter((c) => !c.deletedAt).map((c) => c.id));
  const liveModeIds = new Set(modes.filter((m) => !m.deletedAt).map((m) => m.id));
  const favs = usableFavorites(allFavs, liveCatIds, liveModeIds);
  const repeatable = !!last && liveCatIds.has(last.categoryId) && liveModeIds.has(last.paymentModeId);
  // Top 7 most-used of this type in the last 90 days (ties/no history: sort_order), + "More".
  const today = useISTToday();
  const recent = useLiveEntries({ from: addDays(today, -(RANK_DAYS - 1)), type });
  const usage = useMemo(() => usageCounts(recent), [recent]);
  const topCats = useMemo(() => topCategories(cats, usage, selectedCat), [cats, usage, selectedCat]);
  const moreRef = useRef<BottomSheetModal>(null);

  const paise = parseRupeesToPaise(amount);
  const canSave = !!paise && !!selectedCat && !!selectedMode;

  const onKey = useCallback((k: KeypadKey) => setAmount((v) => keypadReducer(v, k)), []);

  const pickedTime = (hhmm: string) => {
    setOccurredAt(istDateTime(toISTDate(occurredAt), hhmm));
    setPicker(null);
  };

  // One write per sheet open: the dismiss animation keeps Save tappable for ~220 ms.
  const saved = useRef(false);
  const save = async () => {
    if (!canSave || saved.current) return;
    saved.current = true;
    const input: EntryInput = {
      type, amountPaise: paise, occurredAt, categoryId: selectedCat, paymentModeId: selectedMode, note: note.trim() || null,
    };
    if (initial.id) updateEntry(db, initial.id, input);
    else createEntry(db, userId, input);
    haptic('success');
    onDone();
    void afterEntryWrite(db);
  };

  const remove = () => {
    if (!initial.id || saved.current) return;
    saved.current = true;
    onDone();
    const cat = cats.find((c) => c.id === selectedCat);
    deleteWithUndo(initial.id, [cat && presetName('category', cat), paise && formatINR(paise)].filter(Boolean).join(' '));
  };

  const saveFavorite = () => {
    if (!canSave || favSaved) return;
    const cat = cats.find((c) => c.id === selectedCat);
    createFavorite(db, userId, {
      label: note.trim() || (cat ? presetName('category', cat) : t('add.favorite')),
      type, amountPaise: paise, categoryId: selectedCat, paymentModeId: selectedMode, note: note.trim() || null,
    });
    setFavSaved(true);
    haptic('success');
  };

  const amountColor = type === 'expense' ? colors.expense : colors.income;
  const added = initial.createdAt ? new Date(initial.createdAt) : null;
  return (
    <BottomSheetScrollView contentContainerStyle={[styles.body, { paddingBottom: 16 + bottom }]} keyboardShouldPersistTaps="handled">
      {editing && (
        <View style={styles.editHead}>
          <Text style={[styles.editTitle, { color: colors.ink, fontFamily: font.semibold }]}>{t('add.editTitle')}</Text>
          {added && (
            <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>
              {t('add.addedAt', { when: `${formatISTDate(added)}, ${formatISTTime(added)}` })}
            </Text>
          )}
        </View>
      )}
      <Segmented
        value={type}
        onValueChange={(v) => setType(v as EntryType)}
        buttons={[
          { value: 'expense', label: t('add.expense'), icon: 'arrow-top-right' },
          { value: 'income', label: t('add.income'), icon: 'arrow-bottom-left' },
        ]}
      />
      <Text
        style={[styles.amount, { color: amountColor, fontFamily: font.num.semibold }]}
        accessibilityLiveRegion="polite"
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        ₹ {groupInput(amount)}
      </Text>

      {/* Rows wrap instead of scrolling sideways: the sheet's pan gesture would take the swipe. */}
      {!editing && (favs.length > 0 || repeatable) && (
        <View style={styles.chips}>
          {favs.map((f) => (
            <Pill key={f.id} icon="star-outline" label={`${f.label} ${formatINR(f.amountPaise)}`} onPress={() => prefill(entryFromFavorite(f, new Date()))} />
          ))}
          {repeatable && last && <Pill icon="repeat" label={t('add.repeatLast')} onPress={() => prefill({ ...last, occurredAt: new Date() })} />}
        </View>
      )}

      <View style={styles.chips}>
        {topCats.map((c) => (
          <Pill key={c.id} icon={c.icon} label={presetName('category', c)} selected={c.id === selectedCat} onPress={() => setCategoryId(c.id)} />
        ))}
        {cats.length > topCats.length && (
          <Pill icon="dots-horizontal" label={t('add.more')} onPress={() => moreRef.current?.present()} />
        )}
      </View>
      <CategoryPicker
        ref={moreRef}
        cats={cats}
        selectedId={selectedCat}
        onPick={(id) => {
          setCategoryId(id);
          moreRef.current?.dismiss();
        }}
      />
      <View style={styles.chips}>
        {visibleModes.map((m) => (
          <Pill key={m.id} icon={m.icon} label={presetName('paymentMode', m)} selected={m.id === selectedMode} onPress={() => setModeId(m.id)} />
        ))}
      </View>

      <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="note-text-outline" size={20} color={colors.muted} />
        <BottomSheetTextInput
          value={note}
          onChangeText={setNote}
          maxLength={NOTE_MAX}
          placeholder={t('add.note')}
          accessibilityLabel={t('add.note')}
          placeholderTextColor={colors.muted}
          style={[styles.noteInput, { color: colors.ink, fontFamily: font.medium }]}
        />
        {/* Counter only near the limit; the row's space goes to the date instead. */}
        {note.length >= NOTE_MAX - 20 && (
          <Text style={{ color: colors.muted, fontFamily: font.num.medium, fontSize: 12 }}>{`${note.length}/${NOTE_MAX}`}</Text>
        )}
        {/* Date, then time. Shares the note row to keep Save on screen. */}
        <View style={styles.when}>
          <DateTimeButton
            mode="date"
            variant="link"
            value={occurredAt}
            onChange={(d) => {
              setOccurredAt(d);
              setPicker('time');
            }}
            display={`${formatISTDate(occurredAt)}, ${formatISTTime(occurredAt)}`}
          />
        </View>
      </View>
      <IstTimePicker
        visible={picker === 'time'}
        value={toISTHourMinute(occurredAt)}
        onDismiss={() => setPicker(null)}
        onConfirm={pickedTime}
      />

      <Keypad onKey={onKey} />
      <View style={styles.actions}>
        {editing ? (
          <IconButton
            icon="trash-can-outline"
            mode="outlined"
            size={22}
            iconColor={colors.expense}
            style={[styles.side, { borderColor: colors.outline }]}
            accessibilityLabel={t('add.delete')}
            onPress={remove}
          />
        ) : (
          <IconButton
            icon={favSaved ? 'star' : 'star-outline'}
            mode="outlined"
            size={22}
            iconColor={colors.ink}
            style={[styles.side, { borderColor: colors.outline }]}
            accessibilityLabel={t('add.saveFavorite')}
            disabled={!canSave}
            onPress={saveFavorite}
          />
        )}
        <ActionButton onPress={save} disabled={!canSave} style={styles.save} labelStyle={{ fontSize: 17 }}>
          {t('add.save')}
        </ActionButton>
      </View>
    </BottomSheetScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 8 },
  editHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  editTitle: { fontSize: 20 },
  amount: { textAlign: 'center', fontSize: 52, lineHeight: 60, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingLeft: 14, paddingRight: 14, borderRadius: RADIUS.button, borderWidth: 1 },
  noteInput: { flex: 1, fontSize: 15, padding: 0 },
  when: { marginRight: -12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  side: { width: 52, height: 52, borderRadius: RADIUS.button, margin: 0 },
  save: { flex: 1 },
});
