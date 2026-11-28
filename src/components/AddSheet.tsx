import {
  BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, BottomSheetTextInput,
  useBottomSheetTimingConfigs, type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import {
  createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { createEntry, lastEntry, NOTE_MAX, updateEntry, type EntryInput } from '../db/repo/entries';
import { createFavorite, entryFromFavorite } from '../db/repo/favorites';
import type { Entry, EntryType } from '../db/schema';
import { afterEntryWrite } from '../events/afterEntryWrite';
import { presetName } from '../i18n';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../lib/dates';
import { formatINR, paiseToInput, parseRupeesToPaise } from '../lib/money';
import { useDb, useLiveCategories, useLiveFavorites, useLivePaymentModes } from '../state/DbProvider';
import { useAppColors } from '../theme/theme';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';
import { Keypad } from './AmountKeypad';
import { IstDatePicker, IstTimePicker } from './IstPickers';
import { keypadReducer, type KeypadKey } from './keypad';
import { useUndoDelete } from './UndoSnackbar';

export type AddSheetInitial = Partial<EntryInput> & { id?: string };

/** Opens an existing entry in edit mode. */
export const editInitial = (e: Entry): AddSheetInitial => ({
  id: e.id, type: e.type, amountPaise: e.amountPaise, occurredAt: new Date(e.occurredAt),
  categoryId: e.categoryId, paymentModeId: e.paymentModeId, note: e.note,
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
  const theme = useTheme();
  const { duration } = useMotion();
  const animationConfigs = useBottomSheetTimingConfigs({ duration: duration(MOTION.base) });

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
      <BottomSheetModal
        ref={ref}
        snapPoints={['90%']}
        enableDynamicSizing={false}
        enablePanDownToClose
        animationConfigs={animationConfigs}
        backdropComponent={backdrop}
        backgroundStyle={{ backgroundColor: theme.colors.surface }}
        handleIndicatorStyle={{ backgroundColor: theme.colors.outline }}
      >
        <AddForm key={openCount} initial={initial} onDone={close} />
      </BottomSheetModal>
    </AddSheetContext.Provider>
  );
}

function AddForm({ initial, onDone }: { initial: AddSheetInitial; onDone: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useAppColors();
  const { db, userId } = useDb();
  const allCats = useLiveCategories();
  const modes = useLivePaymentModes();
  const favs = useLiveFavorites();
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
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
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

  // Hidden rows stay selectable only if already chosen (editing an old entry).
  const cats = allCats.filter((c) => c.type === type && (!c.hidden || c.id === categoryId));
  const visibleModes = modes.filter((m) => !m.hidden || m.id === modeId);
  const selectedCat = cats.some((c) => c.id === categoryId) ? categoryId : cats[0]?.id;
  const selectedMode = visibleModes.some((m) => m.id === modeId) ? modeId : visibleModes[0]?.id;

  const paise = parseRupeesToPaise(amount);
  const canSave = !!paise && !!selectedCat && !!selectedMode;

  const onKey = useCallback((k: KeypadKey) => setAmount((v) => keypadReducer(v, k)), []);

  const pickedDate = (ymd: string) => {
    setOccurredAt(istDateTime(ymd, toISTHourMinute(occurredAt)));
    setPicker('time'); // date, then time
  };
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
    deleteWithUndo(initial.id);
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

  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <SegmentedButtons
        value={type}
        onValueChange={(v) => setType(v as EntryType)}
        buttons={[
          { value: 'expense', label: t('add.expense') },
          { value: 'income', label: t('add.income') },
        ]}
      />
      <Text
        variant="displaySmall"
        style={[styles.amount, { color: type === 'expense' ? colors.expense : colors.income }]}
        accessibilityLiveRegion="polite"
      >
        ₹ {amount || '0'}
      </Text>

      {!editing && (favs.length > 0 || last) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {favs.map((f) => (
            <Chip key={f.id} icon="star" mode="outlined" onPress={() => prefill(entryFromFavorite(f, new Date()))}>
              {`${f.label} ${formatINR(f.amountPaise)}`}
            </Chip>
          ))}
          {last && (
            <Chip icon="repeat" mode="outlined" onPress={() => prefill({ ...last, occurredAt: new Date() })}>
              {t('add.repeatLast')}
            </Chip>
          )}
        </ScrollView>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {cats.map((c) => (
          <Chip key={c.id} icon={c.icon} selected={c.id === selectedCat} showSelectedOverlay onPress={() => setCategoryId(c.id)}>
            {presetName('category', c)}
          </Chip>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {visibleModes.map((m) => (
          <Chip key={m.id} icon={m.icon} selected={m.id === selectedMode} showSelectedOverlay onPress={() => setModeId(m.id)}>
            {presetName('paymentMode', m)}
          </Chip>
        ))}
      </ScrollView>

      <BottomSheetTextInput
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        placeholder={t('add.note')}
        placeholderTextColor={theme.colors.onSurfaceVariant}
        style={[styles.note, { color: theme.colors.onSurface, borderColor: theme.colors.outline }]}
      />
      <Button icon="calendar" mode="text" onPress={() => setPicker('date')} style={styles.date}>
        {`${formatISTDate(occurredAt)}, ${formatISTTime(occurredAt)}`}
      </Button>
      <IstDatePicker
        visible={picker === 'date'}
        value={toISTDate(occurredAt)}
        onDismiss={() => setPicker(null)}
        onConfirm={pickedDate}
      />
      <IstTimePicker
        visible={picker === 'time'}
        value={toISTHourMinute(occurredAt)}
        onDismiss={() => setPicker(null)}
        onConfirm={pickedTime}
      />

      <Keypad onKey={onKey} />
      <View style={styles.actions}>
        {editing ? (
          <IconButton icon="delete-outline" mode="outlined" accessibilityLabel={t('add.delete')} onPress={remove} />
        ) : (
          <IconButton
            icon={favSaved ? 'star' : 'star-outline'}
            mode="outlined"
            accessibilityLabel={t('add.saveFavorite')}
            disabled={!canSave}
            onPress={saveFavorite}
          />
        )}
        <Button mode="contained" onPress={save} disabled={!canSave} style={styles.save} contentStyle={styles.saveContent}>
          {t('add.save')}
        </Button>
      </View>
    </BottomSheetScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 10 },
  amount: { textAlign: 'center', marginVertical: 4 },
  chips: { gap: 8 },
  note: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  date: { alignSelf: 'flex-start' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  save: { flex: 1, borderRadius: 16 },
  saveContent: { height: 52 },
});
