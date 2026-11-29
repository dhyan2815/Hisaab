import {
  BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, BottomSheetTextInput,
  useBottomSheetSpringConfigs, useBottomSheetTimingConfigs, type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NOTE_MAX } from '../db/repo/entries';
import { createTransfer, updateTransfer } from '../db/repo/transfers';
import type { Transfer } from '../db/schema';
import { otherPot, transferInput } from '../domain/moveMoney';
import type { Pot } from '../domain/pots';
import { afterEntryWrite } from '../events/afterEntryWrite';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../lib/dates';
import { formatINR, groupInput, rupeesToInput } from '../lib/money';
import { useDb } from '../state/DbProvider';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { ActionButton } from '../ui/ActionButton';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';
import { Keypad } from './AmountKeypad';
import { DateTimeButton } from './DateTimeButton';
import { IstTimePicker } from './IstPickers';
import { keypadReducer, type KeypadKey } from './keypad';
import { Pop } from '../ui/Pop';
import { useUndoDelete } from './UndoSnackbar';

const MoveMoneyContext = createContext<{ openMoveMoney: (t?: Transfer) => void } | null>(null);

export function useMoveMoney() {
  const ctx = useContext(MoveMoneyContext);
  if (!ctx) throw new Error('useMoveMoney outside MoveMoneyProvider');
  return ctx;
}

/** The "Move money" sheet (#19): a transfer between Cash and Online, kept apart from the Add sheet. */
export function MoveMoneyProvider({ children }: { children: ReactNode }) {
  const ref = useRef<BottomSheetModal>(null);
  const [editing, setEditing] = useState<Transfer | undefined>();
  const [openCount, setOpenCount] = useState(0);
  const { colors } = useT();
  const { reduce } = useMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Same motion as the Add sheet: critically damped spring; reduce motion → no animation.
  const spring = useBottomSheetSpringConfigs(MOTION.spring);
  const instant = useBottomSheetTimingConfigs({ duration: 0 });

  const openMoveMoney = useCallback((t?: Transfer) => {
    setEditing(t);
    setOpenCount((n) => n + 1); // fresh form state per open
    ref.current?.present();
  }, []);
  const close = useCallback(() => ref.current?.dismiss(), []);
  const ctx = useMemo(() => ({ openMoveMoney }), [openMoveMoney]);
  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );

  return (
    <MoveMoneyContext.Provider value={ctx}>
      {children}
      <BottomSheetModal
        ref={ref}
        maxDynamicContentSize={height - insets.top}
        enablePanDownToClose
        animationConfigs={reduce ? instant : spring}
        backdropComponent={backdrop}
        backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
        handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
      >
        <MoveForm key={openCount} transfer={editing} onDone={close} />
      </BottomSheetModal>
    </MoveMoneyContext.Provider>
  );
}

function MoveForm({ transfer, onDone }: { transfer?: Transfer; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { bottom } = useSafeAreaInsets();
  const { db, userId } = useDb();
  const { deleteWithUndo } = useUndoDelete();
  // ATM withdrawal (online → cash) is the common case.
  const [from, setFrom] = useState<Pot>(transfer?.fromPot ?? 'online');
  const [amount, setAmount] = useState(transfer ? rupeesToInput(transfer.amountRupees) : '');
  const [note, setNote] = useState(transfer?.note ?? '');
  const [occurredAt, setOccurredAt] = useState(() => (transfer ? new Date(transfer.occurredAt) : new Date()));
  const [picker, setPicker] = useState(false);
  const input = transferInput(amount, from, occurredAt, note);
  const onKey = useCallback((k: KeypadKey) => setAmount((v) => keypadReducer(v, k)), []);
  const potLabel = (p: Pot) => t(`pots.${p}`);

  // One write per open: the dismiss animation keeps Save tappable for a moment.
  const done = useRef(false);
  const save = () => {
    if (!input || done.current) return;
    done.current = true;
    if (transfer) updateTransfer(db, transfer.id, input);
    else createTransfer(db, userId, input);
    haptic('success');
    onDone();
    void afterEntryWrite(db);
  };
  const remove = () => {
    if (!transfer || done.current) return;
    done.current = true;
    onDone();
    deleteWithUndo(transfer.id, formatINR(transfer.amountRupees), 'transfer');
  };

  const potBox = (p: Pot) => (
    <View style={[styles.pot, { backgroundColor: colors.container, borderColor: colors.hairline }]}>
      <MaterialCommunityIcons name={p === 'cash' ? 'cash' : 'bank'} size={20} color={colors.ink} />
      <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>{potLabel(p)}</Text>
    </View>
  );

  return (
    <BottomSheetScrollView contentContainerStyle={[styles.body, { paddingBottom: 16 + bottom }]} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 20 }}>{transfer ? t('move.editTitle') : t('move.title')}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>{t('move.hint')}</Text>
      </View>
      <View style={styles.direction}>
        {potBox(from)}
        <IconButton
          icon="swap-horizontal"
          mode="outlined"
          size={22}
          accessibilityLabel={`${t('move.swap')}: ${t('move.label', { from: potLabel(from), to: potLabel(otherPot(from)) })}`}
          onPress={() => {
            haptic('selection');
            setFrom(otherPot);
          }}
        />
        {potBox(otherPot(from))}
      </View>
      <Pop trigger={amount}>
        <Text
          style={[styles.amount, { color: colors.ink, fontFamily: font.num.semibold }]}
          accessibilityLiveRegion="polite"
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          ₹ {groupInput(amount)}
        </Text>
      </Pop>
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
        <View style={styles.when}>
          <DateTimeButton
            mode="date"
            variant="link"
            value={occurredAt}
            onChange={(d) => {
              setOccurredAt(d);
              setPicker(true);
            }}
            display={`${formatISTDate(occurredAt)}, ${formatISTTime(occurredAt)}`}
          />
        </View>
      </View>
      <IstTimePicker
        visible={picker}
        value={toISTHourMinute(occurredAt)}
        onDismiss={() => setPicker(false)}
        onConfirm={(hhmm) => {
          setOccurredAt(istDateTime(toISTDate(occurredAt), hhmm));
          setPicker(false);
        }}
      />
      <Keypad onKey={onKey} />
      <View style={styles.actions}>
        {transfer && (
          <IconButton
            icon="trash-can-outline"
            mode="outlined"
            size={22}
            iconColor={colors.expense}
            style={[styles.side, { borderColor: colors.outline }]}
            accessibilityLabel={t('move.delete')}
            onPress={remove}
          />
        )}
        <ActionButton onPress={save} disabled={!input} style={styles.save} labelStyle={{ fontSize: 17 }}>
          {t('move.save')}
        </ActionButton>
      </View>
    </BottomSheetScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  head: { gap: 2 },
  direction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pot: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: RADIUS.button, borderWidth: 1 },
  amount: { textAlign: 'center', fontSize: 52, lineHeight: 60, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingLeft: 14, paddingRight: 14, borderRadius: RADIUS.button, borderWidth: 1 },
  noteInput: { flex: 1, fontSize: 15, padding: 0 },
  when: { marginRight: -12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  side: { width: 52, height: 52, borderRadius: RADIUS.button, margin: 0 },
  save: { flex: 1 },
});
