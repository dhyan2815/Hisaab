import {
  BottomSheetBackdrop, BottomSheetTextInput, BottomSheetView,
  useBottomSheetSpringConfigs, useBottomSheetTimingConfigs, type BottomSheetBackdropProps, type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FitText } from '../ui/FitText';
import { useBottomInset } from '../ui/useBottomInset';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Button, Dialog, IconButton, Portal, Text, TouchableRipple } from 'react-native-paper';
import { createEntry, lastEntry, NOTE_MAX, updateEntry, type EntryInput } from '../db/repo/entries';
import type { Category, Entry, EntryType, PaymentMode } from '../db/schema';
import { queueAfterWrite } from '../events/afterEntryWrite';
import { dateLabel, dayMonth, presetName } from '../i18n';
import { addDays, formatISTTime } from '../lib/dates';
import { latestAllowed } from '../domain/when';
import { formatINR, groupInput, rupeesToInput, parseRupees } from '../lib/money';
import { topCategories, usageCounts, RANK_DAYS } from '../domain/categoryRank';
import { parseHiddenNotes, recentNotes } from '../domain/notes';
import { hideRecentNote } from '../db/repo/settings';
import { useDialogFrame } from '../ui/keyboard';
import { defaultModeId, pickableIds } from '../domain/presets';
import {
  useDb, useLiveCategoriesWithDeleted, useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings,
} from '../state/DbProvider';
import { useISTToday } from '../state/useISTToday';
import { Pill } from '../ui/Pill';
import { SheetModal } from '../ui/SheetModal';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { ActionButton } from '../ui/ActionButton';
import { avatarColors } from '../ui/avatar';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';
import { DateTimeButton, FlashText } from './DateTimeButton';
import { Keypad } from './AmountKeypad';
import { Pop } from '../ui/Pop';
import { useCategoryEditor } from './CategoryEditor';
import { CategoryPicker } from './CategoryPicker';
import { usePaymentModeEditor } from './PaymentModeEditor';
import { keypadReducer, type KeypadKey } from './keypad';
import { useUndoDelete } from './UndoSnackbar';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Share of the screen the sheet takes while entering the amount. */
const SHEET_SHARE = 0.76;
/** Quick-fill chips under the note (repeat last, recent notes): one fixed-height row that scrolls sideways. */
const QUICK_CHIPS = 6;
/** 4 rows of 44 + 3 gaps of 8: the keypad never gets squeezed below this. */
const KEYPAD_MIN = 4 * 44 + 3 * 8;
/** Height of the sheet's drag handle, above the form. */
const HANDLE = 24;
const NOTE_LIST = 4;

export type AddSheetInitial = Partial<EntryInput> & { id?: string; createdAt?: string };

/** Opens an existing entry in edit mode. */
export const editInitial = (e: Entry): AddSheetInitial => ({
  id: e.id, type: e.type, amountRupees: e.amountRupees, occurredAt: new Date(e.occurredAt),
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
  const ctx = useMemo(() => ({ openAddSheet }), [openAddSheet]);

  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );

  return (
    <AddSheetContext.Provider value={ctx}>
      {children}
      <SheetModal
        ref={ref}
        // Hugs its content (a fixed share of the screen for the amount, shorter while writing a note).
        maxDynamicContentSize={height - insets.top}
        enablePanDownToClose
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        // Edge-to-edge (Expo 58) never resizes the window for the keyboard, and in "adjustResize" mode the
        // sheet waits for that resize, so the note box stayed under the keyboard. "adjustPan" makes the
        // sheet lift itself by the keyboard height.
        android_keyboardInputMode="adjustPan"
        animationConfigs={animationConfigs}
        backdropComponent={backdrop}
        backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
        handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
      >
        <AddForm key={openCount} initial={initial} onDone={close} />
      </SheetModal>
    </AddSheetContext.Provider>
  );
}

/**
 * Two modes (S07 v2, "P2"):
 * - amount: type radios | amount, a card of labelled rows (Category, Paid with, When), the note box with
 *   quick-fill chips, the number pad and Save. Fills SHEET_SHARE of the screen.
 * - note (note box focused): the phone's own keyboard replaces the number pad; the amount card and rows
 *   fold into one summary line with Done, and recent notes fill the space above the keyboard.
 */
function AddForm({ initial, onDone }: { initial: AddSheetInitial; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const bottom = useBottomInset();
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { db, userId } = useDb();
  // With deleted rows, so editing an old entry keeps its (deleted) category and mode selected (#19).
  const allCats = useLiveCategoriesWithDeleted();
  const modes = useLivePaymentModesWithDeleted();
  const { deleteWithUndo } = useUndoDelete();
  const editing = !!initial.id;
  const [last] = useState(() => (editing ? null : lastEntry(db)));

  const [type, setType] = useState<EntryType>(initial.type ?? 'expense');
  const [amount, setAmount] = useState(initial.amountRupees ? rupeesToInput(initial.amountRupees) : '');
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [modeId, setModeId] = useState(() => initial.paymentModeId ?? last?.paymentModeId);
  const [note, setNote] = useState(initial.note ?? '');
  const [occurredAt, setOccurredAt] = useState(initial.occurredAt ?? new Date());
  const [writing, setWriting] = useState(false);
  // Back hides the keyboard but leaves the note focused, so the form would stay in note mode without a keyboard and
  // the next Back would close the sheet. Dropping the focus brings the amount and Save back instead.
  useEffect(() => {
    if (!writing) return;
    const sub = Keyboard.addListener('keyboardDidHide', () => Keyboard.dismiss());
    return () => sub.remove();
  }, [writing]);

  /** Repeat last only pre-fills the form; the user still taps Save. */
  const prefill = (p: EntryInput) => {
    setType(p.type);
    setAmount(rupeesToInput(p.amountRupees));
    setCategoryId(p.categoryId);
    setModeId(p.paymentModeId);
    setNote(p.note ?? '');
    setOccurredAt(p.occurredAt);
    haptic('selection');
  };

  // Deleted rows stay selectable only for the entry being edited, so saving never silently re-files it.
  // Memoised so a keypad tap (amount state) doesn't rebuild lists or re-render the picker sheets.
  const cats = useMemo(() => pickableIds(allCats, initial.categoryId).filter((c) => c.type === type), [allCats, initial.categoryId, type]);
  const visibleModes = useMemo(() => pickableIds(modes, initial.paymentModeId), [modes, initial.paymentModeId]);
  const selectedCat = cats.some((c) => c.id === categoryId) ? categoryId : cats[0]?.id;
  const selectedMode = defaultModeId(modeId, visibleModes);
  const liveCatIds = useMemo(() => new Set(allCats.filter((c) => !c.deletedAt).map((c) => c.id)), [allCats]);
  const liveModeIds = useMemo(() => new Set(modes.filter((m) => !m.deletedAt).map((m) => m.id)), [modes]);
  const repeatable = !!last && liveCatIds.has(last.categoryId) && liveModeIds.has(last.paymentModeId);
  // The category picker lists the 7 most-used of this type (last 90 days) first, then the rest.
  const today = useISTToday();
  const recent = useLiveEntries({ from: addDays(today, -(RANK_DAYS - 1)), type });
  const usage = useMemo(() => usageCounts(recent), [recent]);
  const topCats = useMemo(() => topCategories(cats, usage, selectedCat), [cats, usage, selectedCat]);
  const pickerCats = useMemo(() => [...topCats, ...cats.filter((c) => !topCats.includes(c))], [topCats, cats]);
  const { hiddenNotes } = useLiveSettings();
  const notes = useMemo(() => recentNotes(recent, NOTE_LIST, parseHiddenNotes(hiddenNotes)), [recent, hiddenNotes]);
  // ✕ on a recent note asks first, then hides it from Recent (entries keep it; it returns if used again).
  const [hideAsk, setHideAsk] = useState<string | null>(null);
  const askHide = useCallback((n: string) => { haptic('selection'); setHideAsk(n); }, []);
  const catRef = useRef<BottomSheetModal>(null);
  const modeRef = useRef<BottomSheetModal>(null);

  const cat = cats.find((c) => c.id === selectedCat);
  // A newly added category is picked straight away.
  const { add: addCat, edit: editCat, dialogs: categoryDialogs } = useCategoryEditor(type, (id) => { setCategoryId(id); catRef.current?.dismiss(); });
  const { add: addMode, edit: editMode, dialogs: modeDialogs } = usePaymentModeEditor((id) => { setModeId(id); modeRef.current?.dismiss(); });
  const mode = visibleModes.find((m) => m.id === selectedMode);
  const rupees = parseRupees(amount);
  const canSave = !!rupees && !!selectedCat && !!selectedMode;

  const onKey = useCallback((k: KeypadKey) => setAmount((v) => keypadReducer(v, k)), []);

  // One write per sheet open: the dismiss animation keeps Save tappable for ~220 ms.
  const saved = useRef(false);
  const save = async () => {
    if (!canSave || saved.current) return;
    saved.current = true;
    const input: EntryInput = {
      type, amountRupees: rupees, occurredAt, categoryId: selectedCat, paymentModeId: selectedMode, note: note.trim() || null,
    };
    if (initial.id) updateEntry(db, initial.id, input);
    else createEntry(db, userId, input);
    haptic('success');
    onDone();
    queueAfterWrite(db);
  };

  const remove = () => {
    if (!initial.id || saved.current) return;
    saved.current = true;
    onDone();
    deleteWithUndo(initial.id, [cat && presetName('category', cat), rupees && formatINR(rupees)].filter(Boolean).join(' '));
  };


  const pickType = (v: EntryType) => {
    if (v === type) return;
    haptic('selection');
    setType(v);
  };

  const modeLabel = t(type === 'expense' ? 'add.paidWith' : 'add.receivedIn');
  const amountColor = type === 'expense' ? colors.expense : colors.income;
  const added = initial.createdAt ? new Date(initial.createdAt) : null;
  const when = `${dateLabel(occurredAt)}, ${formatISTTime(occurredAt)}`;
  const catAv = cat ? avatarColors(cat.color, dark) : null;
  const caps = [styles.caps, { color: colors.muted, fontFamily: font.semibold }];
  const card = { backgroundColor: colors.container, borderColor: colors.hairline };

  // Quick fill: Repeat last pre-fills the whole entry; recent notes fill only the note.
  const quick: { key: string; icon: string; label: string; onPress: () => void; onClose?: () => void }[] = [];
  if (!editing && repeatable && last) quick.push({ key: 'last', icon: 'repeat', label: t('add.repeatLast'), onPress: () => prefill({ ...last, occurredAt: new Date() }) });
  for (const n of notes) if (n.note !== note.trim()) quick.push({ key: `n${n.note}`, icon: 'history', label: n.note, onPress: () => setNote(n.note), onClose: () => askHide(n.note) });

  const row = (icon: Icon, avatar: { bg: string; fg: string }, label: string, value: string, onPress: () => void, last = false, flash = 0) => (
    <TouchableRipple accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress}
      style={[styles.row, !last && { borderBottomColor: colors.outline, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.rowIn}>
        <View style={[styles.avatar, { backgroundColor: avatar.bg }]}>
          <MaterialCommunityIcons name={icon} size={18} color={avatar.fg} />
        </View>
        {/* A value that doesn't fit beside its label goes under it, so large text never cuts it. */}
        <View style={styles.rowText}>
          <Text style={[styles.rowLabel, { color: colors.muted, fontFamily: font.medium }]}>{label}</Text>
          <FlashText flash={flash} color={colors.ink} style={[styles.rowValue, { fontFamily: font.semibold }]}>{value}</FlashText>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.muted} />
      </View>
    </TouchableRipple>
  );

  const noteBox = (
    <View style={[styles.note, { borderColor: writing ? colors.primary : colors.outline, backgroundColor: colors.background }]}>
      <MaterialCommunityIcons name="pencil-outline" size={18} color={writing ? colors.primary : colors.muted} />
      <BottomSheetTextInput
        value={note}
        onChangeText={setNote}
        onFocus={() => setWriting(true)}
        onBlur={() => setWriting(false)}
        maxLength={NOTE_MAX}
        multiline
        placeholder={t('add.notePrompt')}
        accessibilityLabel={t('add.note')}
        placeholderTextColor={colors.muted}
        style={[styles.noteInput, writing && styles.noteInputOpen, { color: colors.ink, fontFamily: font.medium }]}
      />
      {note.length >= NOTE_MAX - 20 && (
        <Text style={{ color: colors.muted, fontFamily: font.num.medium, fontSize: 12 }}>{`${note.length}/${NOTE_MAX}`}</Text>
      )}
    </View>
  );

  const pickers = useMemo(() => (
    <>
      <CategoryPicker ref={catRef} cats={pickerCats} selectedId={selectedCat} onAdd={addCat} onEdit={(c) => editCat(c as Category)}
        onPick={(id) => { setCategoryId(id); catRef.current?.dismiss(); }} />
      <CategoryPicker ref={modeRef} kind="paymentMode" title={modeLabel} cats={visibleModes} selectedId={selectedMode}
        onAdd={addMode} onEdit={(m) => editMode(m as PaymentMode)}
        onPick={(id) => { setModeId(id); modeRef.current?.dismiss(); }} />
    </>
  ), [pickerCats, selectedCat, visibleModes, selectedMode, modeLabel, addCat, editCat, addMode, editMode]);

  // One tree for both modes, so the note box (and its keyboard focus) survives the switch.
  return (
    // Two styles at most: BottomSheetView drops the rest of the list without a word.
    <BottomSheetView style={[styles.body, {
      maxHeight: height - top - HANDLE,
      ...(writing ? { paddingBottom: 12 } : { minHeight: Math.round(height * SHEET_SHARE), paddingBottom: 12 + bottom }),
    }]}>
      {/* On a short screen or with large text only this part gives way and scrolls: the pad and Save stay whole. */}
      <GHScrollView style={styles.form} contentContainerStyle={styles.formIn} keyboardShouldPersistTaps="handled"
        alwaysBounceVertical={false} nestedScrollEnabled persistentScrollbar>
      {writing && (
        <View style={[styles.summary, card]}>
          <Text numberOfLines={1} style={[styles.flex, { color: colors.ink, fontFamily: font.medium, fontSize: 14 }]}>
            <Text style={{ color: amountColor, fontFamily: font.num.semibold }}>{`₹${groupInput(amount) || '0'}`}</Text>
            {[cat && presetName('category', cat), mode && presetName('paymentMode', mode)].filter(Boolean).map((v) => ` · ${v}`).join('')}
          </Text>
          <TouchableRipple borderless accessibilityRole="button" onPress={() => Keyboard.dismiss()} style={styles.done}>
            <Text style={{ color: colors.primary, fontFamily: font.bold, fontSize: 15 }}>{t('add.done')}</Text>
          </TouchableRipple>
        </View>
      )}
      {!writing && editing && (
        <View style={styles.editHead}>
          <Text style={[styles.editTitle, { color: colors.ink, fontFamily: font.semibold }]}>{t('add.editTitle')}</Text>
          {added && (
            <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>
              {t('add.addedAt', { when: `${dateLabel(added)}, ${formatISTTime(added)}` })}
            </Text>
          )}
        </View>
      )}

      {/* Type (stacked radios) | amount, one card split down the middle. */}
      {!writing && (
        <View style={[styles.head, card]}>
          <View accessibilityRole="radiogroup" style={[styles.half, styles.types, { borderRightColor: colors.outline }]}>
            {(['expense', 'income'] as const).map((v) => {
              const on = v === type;
              const c = v === 'expense' ? colors.expense : colors.income;
              return (
                <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => pickType(v)} style={styles.radio}>
                  <View style={[styles.dot, { borderColor: on ? c : colors.outline, borderWidth: on ? 5 : 1.5 }]} />
                  <Text style={{ color: on ? colors.ink : colors.muted, fontFamily: on ? font.bold : font.medium, fontSize: 15 }}>
                    {t(`add.${v}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={[styles.half, styles.amountCol]}>
            <Text style={caps}>{t('add.amount')}</Text>
            <Pop trigger={amount} style={styles.pop}>
              <FitText
                style={[styles.amount, { color: amountColor, fontFamily: font.num.semibold }]}
                accessibilityLiveRegion="polite"
                maxFontSizeMultiplier={1.2}
              >
                {`₹${groupInput(amount) || '0'}`}
              </FitText>
            </Pop>
          </View>
        </View>
      )}

      {!writing && (
        <View style={[styles.group, card]}>
          {row((cat?.icon ?? 'shape-outline') as Icon, catAv ?? { bg: colors.container2, fg: colors.ink }, t('add.category'),
            cat ? presetName('category', cat) : '—', () => catRef.current?.present())}
          {row((mode?.icon ?? 'wallet-outline') as Icon, { bg: colors.primaryContainer, fg: colors.onPrimaryContainer }, modeLabel,
            mode ? presetName('paymentMode', mode) : '—', () => modeRef.current?.present())}
          <DateTimeButton
            mode="datetime"
            value={occurredAt}
            max={latestAllowed(new Date(), initial.occurredAt)}
            onChange={setOccurredAt}
            renderTrigger={(_, open, flash) => row('calendar-blank-outline', { bg: colors.container2, fg: colors.ink }, t('add.when'), when, open, true, flash)}
          />
        </View>
      )}

      <View style={styles.noteBlock}>
        <Text style={caps}>{writing ? t('add.note') : t('add.noteRecent')}</Text>
        {noteBox}
        {!writing && quick.length > 0 && (
          <GHScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            style={styles.chipsScroll} contentContainerStyle={styles.chips}>
            {quick.slice(0, QUICK_CHIPS).map((q) => (
              <Pill key={q.key} icon={q.icon} label={q.label} onPress={q.onPress} style={styles.chip}
                onClose={q.onClose} closeLabel={t('add.hideNoteA11y', { note: q.label })} />
            ))}
          </GHScrollView>
        )}
      </View>

      {/* Note mode: recent notes fill the space above the phone keyboard. */}
      {writing && notes.length > 0 && (
        <View>
          <Text style={[caps, styles.listHead]}>{t('add.recentNotes')}</Text>
          {notes.map((n) => (
            // Web renders the button role as <button>, which can't hold the ✕ button.
            <TouchableRipple key={n.note} accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
              onPress={() => { haptic('selection'); setNote(n.note); }}
              style={[styles.noteRow, { borderBottomColor: colors.hairline }]}>
              <View style={styles.rowIn}>
                <MaterialCommunityIcons name="history" size={18} color={colors.muted} />
                <Text numberOfLines={1} style={[styles.flex, { color: colors.ink, fontFamily: font.medium, fontSize: 15 }]}>{n.note}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 12 }}>
                  {n.date === today ? t('home.today') : n.date === addDays(today, -1) ? t('home.yesterday') : dayMonth(n.date, t)}
                </Text>
                <IconButton icon="close" size={16} iconColor={colors.muted} style={styles.noteX}
                  accessibilityLabel={t('add.hideNoteA11y', { note: n.note })} onPress={() => askHide(n.note)} />
              </View>
            </TouchableRipple>
          ))}
        </View>
      )}
      </GHScrollView>

      {!writing && (
        <View style={styles.pad}>
          <Keypad onKey={onKey} fill />
        </View>
      )}
      {!writing && (
        <View style={styles.actions}>
          {editing && (
            <IconButton icon="trash-can-outline" mode="outlined" size={22} iconColor={colors.expense}
              style={[styles.side, { borderColor: colors.outline }]} accessibilityLabel={t('add.delete')} onPress={remove} />
          )}
          <ActionButton onPress={save} disabled={!canSave} style={styles.flex} labelStyle={{ fontSize: 17 }}>
            {t('add.save')}
          </ActionButton>
        </View>
      )}
      {pickers}
      {categoryDialogs}
      {modeDialogs}
      <HideNoteDialog note={hideAsk} onDismiss={() => setHideAsk(null)}
        onConfirm={() => { if (hideAsk) hideRecentNote(db, userId, hideAsk); haptic('light'); setHideAsk(null); }} />
    </BottomSheetView>
  );
}

/** "Remove 'chai' from recent?" — a Paper dialog above the Add sheet, lifted clear of the keyboard. */
function HideNoteDialog({ note, onConfirm, onDismiss }: { note: string | null; onConfirm: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
  return (
    <Portal>
      <Dialog visible={!!note} onDismiss={onDismiss} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
        <Dialog.Title>{t('add.hideNoteTitle', { note: note ?? '' })}</Dialog.Title>
        <Dialog.Content>
          <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>{t('add.hideNoteBody')}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{t('common.cancel')}</Button>
          <Button textColor={colors.expense} onPress={onConfirm}>{t('add.hideNote')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  form: { flexGrow: 0 },
  formIn: { gap: 10 },
  pad: { flexGrow: 1, flexShrink: 0, flexBasis: KEYPAD_MIN },
  flex: { flex: 1 },
  editHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  editTitle: { fontSize: 20 },
  caps: { fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  head: { flexDirection: 'row', borderRadius: RADIUS.card, borderWidth: 1, paddingVertical: 8 },
  half: { flex: 1, minWidth: 0 },
  types: { borderRightWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8, justifyContent: 'center' },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 6 },
  dot: { width: 18, height: 18, borderRadius: 9 },
  amountCol: { alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 14, gap: 2 },
  pop: { alignSelf: 'stretch', transformOrigin: 'right' },
  amount: { fontSize: 36, lineHeight: 44, letterSpacing: -1, fontVariant: ['tabular-nums'], alignSelf: 'stretch', textAlign: 'right' },
  group: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  row: { paddingHorizontal: 12, paddingVertical: 9 },
  rowIn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 14 },
  rowText: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 },
  rowValue: { flexGrow: 1, flexShrink: 1, fontSize: 15, textAlign: 'right' },
  noteBlock: { gap: 6 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, borderRadius: RADIUS.button, borderWidth: 1 },
  noteInput: { flex: 1, fontSize: 15, padding: 0, maxHeight: 96 },
  noteInputOpen: { minHeight: 64, paddingVertical: 10, textAlignVertical: 'top' },
  chipsScroll: { flexGrow: 0, height: 36 },
  chips: { flexDirection: 'row', gap: 6, paddingRight: 16 },
  chip: { maxWidth: 240 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  side: { width: 52, height: 52, borderRadius: RADIUS.button, margin: 0 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: RADIUS.button, borderWidth: 1, paddingLeft: 14, paddingRight: 4, minHeight: 48 },
  done: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.button },
  listHead: { marginTop: 4, marginBottom: 2 },
  noteRow: { paddingVertical: 12, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  noteX: { margin: 0, width: 28, height: 28 },
  dialog: { borderRadius: RADIUS.dialog, borderWidth: 1 },
});
