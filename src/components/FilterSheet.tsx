import {
  BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, BottomSheetTextInput,
  useBottomSheetTimingConfigs, type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { forwardRef, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import type { EntryFilter } from '../db/repo/entries';
import type { EntryType } from '../db/schema';
import { presetName } from '../i18n';
import { IST, formatISTDate, istDateTime, toISTDate } from '../lib/dates';
import { paiseToInput, parseRupeesToPaise } from '../lib/money';
import { useLiveCategories, useLivePaymentModes } from '../state/DbProvider';
import { MOTION, useMotion } from '../ui/motion';

type Props = { filter: EntryFilter; onApply: (f: EntryFilter) => void };

const toggle = (ids: string[] | undefined, id: string) => {
  const s = new Set(ids);
  if (!s.delete(id)) s.add(id);
  return [...s];
};

/** Filter editor for Search. Keeps a draft; nothing changes until Apply. */
export const FilterSheet = forwardRef<BottomSheetModal, Props>(function FilterSheet({ filter, onApply }, ref) {
  const theme = useTheme();
  const { duration } = useMotion();
  const [openCount, setOpenCount] = useState(0);
  const animationConfigs = useBottomSheetTimingConfigs({ duration: duration(MOTION.base) });
  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );
  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={['85%']}
      enableDynamicSizing={false}
      enablePanDownToClose
      animationConfigs={animationConfigs}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: theme.colors.surface }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.outline }}
      onDismiss={() => setOpenCount((n) => n + 1)}
    >
      {/* Fresh draft per open, starting from the live filter. */}
      <Draft key={openCount} filter={filter} onApply={(f) => { onApply(f); (ref as { current: BottomSheetModal | null }).current?.dismiss(); }} />
    </BottomSheetModal>
  );
});

function Draft({ filter, onApply }: Props) {
  const { t } = useTranslation();
  const cats = useLiveCategories();
  const modes = useLivePaymentModes();
  const [type, setType] = useState<EntryType | 'all'>(filter.type ?? 'all');
  const [catIds, setCatIds] = useState(filter.categoryIds ?? []);
  const [modeIds, setModeIds] = useState(filter.paymentModeIds ?? []);
  const [from, setFrom] = useState(filter.from);
  const [to, setTo] = useState(filter.to);
  const [min, setMin] = useState(filter.minPaise != null ? paiseToInput(filter.minPaise) : '');
  const [max, setMax] = useState(filter.maxPaise != null ? paiseToInput(filter.maxPaise) : '');
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);

  const minPaise = min ? parseRupeesToPaise(min) : undefined;
  const maxPaise = max ? parseRupeesToPaise(max) : undefined;
  const badAmount = minPaise === null || maxPaise === null;
  const shownCats = cats.filter((c) => type === 'all' || c.type === type);

  const onPick = (e: DateTimePickerEvent, d?: Date) => {
    const which = picker;
    setPicker(null);
    if (e.type !== 'set' || !d) return;
    (which === 'from' ? setFrom : setTo)(toISTDate(d));
  };

  const apply = () => onApply({
    ...filter,
    type: type === 'all' ? undefined : type,
    categoryIds: catIds.filter((id) => shownCats.some((c) => c.id === id)),
    paymentModeIds: modeIds,
    from, to,
    minPaise: minPaise ?? undefined,
    maxPaise: maxPaise ?? undefined,
  });
  const reset = () => onApply({ text: filter.text });

  const amountInput = (label: string, value: string, set: (v: string) => void) => (
    <TextInput
      mode="outlined"
      label={label}
      value={value}
      onChangeText={set}
      keyboardType="decimal-pad"
      left={<TextInput.Affix text="₹" />}
      style={styles.flex}
      render={(p) => <BottomSheetTextInput {...(p as object)} />}
    />
  );

  return (
    <BottomSheetScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <SegmentedButtons
        value={type}
        onValueChange={(v) => setType(v as EntryType | 'all')}
        buttons={[
          { value: 'all', label: t('search.all') },
          { value: 'expense', label: t('add.expense') },
          { value: 'income', label: t('add.income') },
        ]}
      />
      <Text variant="titleSmall">{t('add.category')}</Text>
      <View style={styles.wrap}>
        {shownCats.map((c) => (
          <Chip key={c.id} icon={c.icon} selected={catIds.includes(c.id)} showSelectedOverlay onPress={() => setCatIds((s) => toggle(s, c.id))}>
            {presetName('category', c)}
          </Chip>
        ))}
      </View>
      <Text variant="titleSmall">{t('add.paymentMode')}</Text>
      <View style={styles.wrap}>
        {modes.map((m) => (
          <Chip key={m.id} icon={m.icon} selected={modeIds.includes(m.id)} showSelectedOverlay onPress={() => setModeIds((s) => toggle(s, m.id))}>
            {presetName('paymentMode', m)}
          </Chip>
        ))}
      </View>
      <Text variant="titleSmall">{t('search.dateRange')}</Text>
      <View style={styles.row}>
        <Chip icon="calendar" style={styles.flex} onPress={() => setPicker('from')} onClose={from ? () => setFrom(undefined) : undefined}>
          {from ? formatISTDate(istDateTime(from, '12:00')) : t('search.from')}
        </Chip>
        <Chip icon="calendar" style={styles.flex} onPress={() => setPicker('to')} onClose={to ? () => setTo(undefined) : undefined}>
          {to ? formatISTDate(istDateTime(to, '12:00')) : t('search.to')}
        </Chip>
      </View>
      {picker && (
        <DateTimePicker
          value={istDateTime((picker === 'from' ? from : to) ?? toISTDate(new Date()), '12:00')}
          mode="date"
          timeZoneName={IST}
          onChange={onPick}
        />
      )}
      <Text variant="titleSmall">{t('search.amountRange')}</Text>
      <View style={styles.row}>
        {amountInput(t('search.min'), min, setMin)}
        {amountInput(t('search.max'), max, setMax)}
      </View>
      <HelperText type="error" visible={badAmount}>{t('search.badAmount')}</HelperText>
      <View style={styles.row}>
        <Button mode="text" style={styles.flex} onPress={reset}>{t('search.reset')}</Button>
        <Button mode="contained" style={styles.flex} disabled={badAmount} onPress={apply}>{t('search.apply')}</Button>
      </View>
    </BottomSheetScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
