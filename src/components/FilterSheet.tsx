import {
  BottomSheetBackdrop, BottomSheetScrollView, BottomSheetTextInput,
  useBottomSheetTimingConfigs, type BottomSheetBackdropProps, type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import type { EntryFilter } from '../db/repo/entries';
import type { EntryType } from '../db/schema';
import { presetName } from '../i18n';
import { formatISTDate, istDateTime, toISTDate } from '../lib/dates';
import { rupeesToInput, parseRupees } from '../lib/money';
import { modeIdsForPot } from '../domain/pots';
import { useLiveCategories, useLivePaymentModes, useLivePaymentModesWithDeleted, useLiveSettings } from '../state/DbProvider';
import { PotFilter } from './PotFilter';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { ActionButton } from '../ui/ActionButton';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { Pill } from '../ui/Pill';
import { Segmented } from '../ui/Segmented';
import { SHEET_SNAP, sheetFooterPadding, useSheetFrame } from '../ui/sheet';
import { SheetModal } from '../ui/SheetModal';
import { WhenPicker } from './WhenPicker';

/** categoriesOnly: just type + categories (Home's and Calendar's filter). */
type Props = { filter: EntryFilter; onApply: (f: EntryFilter) => void; categoriesOnly?: boolean };

const toggle = (ids: string[] | undefined, id: string) => {
  const s = new Set(ids);
  if (!s.delete(id)) s.add(id);
  return [...s];
};

/** Filter editor for Search, Home and Calendar. Keeps a draft; nothing changes until Apply. */
export const FilterSheet = forwardRef<BottomSheetModal, Props>(function FilterSheet({ filter, onApply, categoriesOnly }, ref) {
  const { colors } = useT();
  const { duration } = useMotion();
  const { topInset } = useSheetFrame();
  const [openCount, setOpenCount] = useState(0);
  const animationConfigs = useBottomSheetTimingConfigs({ duration: duration(MOTION.base), easing: EASE });
  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );
  return (
    <SheetModal
      ref={ref}
      snapPoints={[categoriesOnly ? SHEET_SNAP.filterHome : SHEET_SNAP.filterFull]}
      topInset={topInset}
      enableDynamicSizing={false}
      enablePanDownToClose
      animationConfigs={animationConfigs}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
      handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
      onDismiss={() => setOpenCount((n) => n + 1)}
    >
      {/* Fresh draft per open, starting from the live filter. */}
      <Draft key={openCount} filter={filter} categoriesOnly={categoriesOnly} onApply={(f) => { onApply(f); (ref as { current: BottomSheetModal | null }).current?.dismiss(); }} />
    </SheetModal>
  );
});

function Draft({ filter, onApply, categoriesOnly }: Props) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { bottom } = useSheetFrame();
  const cats = useLiveCategories();
  const modes = useLivePaymentModes();
  const allModes = useLivePaymentModesWithDeleted();
  const potsOn = !!useLiveSettings().potsEnabled;
  const [type, setType] = useState<EntryType | 'all'>(filter.type ?? 'all');
  const [catIds, setCatIds] = useState(filter.categoryIds ?? []);
  const [modeIds, setModeIds] = useState(filter.paymentModeIds ?? []);
  const [from, setFrom] = useState(filter.from);
  const [to, setTo] = useState(filter.to);
  const [min, setMin] = useState(filter.minRupees != null ? rupeesToInput(filter.minRupees) : '');
  const [max, setMax] = useState(filter.maxRupees != null ? rupeesToInput(filter.maxRupees) : '');
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);

  const minRupees = min ? parseRupees(min) : undefined;
  const maxRupees = max ? parseRupees(max) : undefined;
  const badAmount = minRupees === null || maxRupees === null;
  const shownCats = cats.filter((c) => type === 'all' || c.type === type);

  const onPick = (d: Date) => {
    (picker === 'from' ? setFrom : setTo)(toISTDate(d));
    setPicker(null);
  };

  const apply = () => onApply({
    ...filter,
    type: type === 'all' ? undefined : type,
    categoryIds: catIds.filter((id) => shownCats.some((c) => c.id === id)),
    paymentModeIds: modeIds,
    from, to,
    minRupees: minRupees ?? undefined,
    maxRupees: maxRupees ?? undefined,
  });
  const reset = () => onApply({ text: filter.text });

  const amountInput = (label: string, value: string, set: (v: string) => void) => (
    <TextInput
      mode="outlined"
      label={label}
      value={value}
      onChangeText={set}
      keyboardType="number-pad"
      left={<TextInput.Affix text="₹" />}
      style={styles.flex}
      render={(p) => <BottomSheetTextInput {...(p as object)} />}
    />
  );

  return (
    <View style={styles.fill}>
    <BottomSheetScrollView style={styles.fill} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Text variant="titleLarge" style={{ color: colors.ink }}>{t('search.filters')}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>{t('search.draftHint')}</Text>
      </View>
      <Segmented
        value={type}
        onValueChange={(v) => setType(v as EntryType | 'all')}
        buttons={[
          { value: 'all', label: t('search.all'), icon: 'check' },
          { value: 'expense', label: t('add.expense'), icon: 'check' },
          { value: 'income', label: t('add.income'), icon: 'check' },
        ]}
      />
      <Text style={[styles.label, { color: colors.ink, fontFamily: font.semibold }]}>{t('add.category')}</Text>
      <View style={styles.wrap}>
        {shownCats.map((c) => (
          <Pill key={c.id} icon={c.icon} label={presetName('category', c)} selected={catIds.includes(c.id)} onPress={() => setCatIds((s) => toggle(s, c.id))} />
        ))}
      </View>
      {!categoriesOnly && (<>
      <Text style={[styles.label, { color: colors.ink, fontFamily: font.semibold }]}>{t('add.paymentMode')}</Text>
      {/* Cash vs Online (#19): a shortcut that selects every mode in the pot, deleted ones included. */}
      {potsOn && (
        <PotFilter
          value={!modeIds.length ? 'all' : (['cash', 'online'] as const).find((p) => sameSet(modeIds, modeIdsForPot(allModes, p))) ?? ''}
          onChange={(p) => setModeIds(p === 'all' ? [] : modeIdsForPot(allModes, p))}
        />
      )}
      <View style={styles.wrap}>
        {modes.map((m) => (
          <Pill key={m.id} icon={m.icon} label={presetName('paymentMode', m)} selected={modeIds.includes(m.id)} onPress={() => setModeIds((s) => toggle(s, m.id))} />
        ))}
      </View>
      <Text style={[styles.label, { color: colors.ink, fontFamily: font.semibold }]}>{t('search.dateRange')}</Text>
      <View style={styles.row}>
        <Pill icon="calendar-blank-outline" style={styles.flex} selected={!!from} label={from ? formatISTDate(istDateTime(from, '12:00')) : t('search.from')} onPress={() => setPicker('from')} onClose={from ? () => setFrom(undefined) : undefined} />
        <Pill icon="calendar-blank-outline" style={styles.flex} selected={!!to} label={to ? formatISTDate(istDateTime(to, '12:00')) : t('search.to')} onPress={() => setPicker('to')} onClose={to ? () => setTo(undefined) : undefined} />
      </View>
      <WhenPicker
        visible={!!picker}
        mode="date"
        value={istDateTime((picker === 'from' ? from : to) ?? toISTDate(new Date()), '12:00')}
        max={new Date()}
        onDismiss={() => setPicker(null)}
        onConfirm={onPick}
      />
      <Text style={[styles.label, { color: colors.ink, fontFamily: font.semibold }]}>{t('search.amountRange')}</Text>
      <View style={styles.row}>
        {amountInput(t('search.min'), min, setMin)}
        {amountInput(t('search.max'), max, setMax)}
      </View>
      <HelperText type="error" visible={badAmount}>{t('search.badAmount')}</HelperText>
      </>)}
    </BottomSheetScrollView>
    {/* Pinned under the scrolling body and above the navigation bar, so it never scrolls away or sits beneath the bar. */}
    <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.hairline, paddingBottom: sheetFooterPadding(bottom) }]}>
      <ActionButton tone="outline" style={styles.flex} onPress={reset}>{t('search.reset')}</ActionButton>
      <ActionButton style={styles.flex} disabled={badAmount} onPress={apply}>{t('search.apply')}</ActionButton>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { padding: 16, paddingTop: 4, gap: 10 },
  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 14, marginTop: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
