import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { istDateTime, toISTDate } from '../lib/dates';
import { formatBalance, parseRupees } from '../lib/money';
import { useT } from '../theme/theme';
import { FitText } from '../ui/FitText';
import { ActionButton } from '../ui/ActionButton';
import { Keypad } from './AmountKeypad';
import { DateTimeButton } from './DateTimeButton';
import { editKey, type KeypadKey } from './keypad';
import { Pop } from '../ui/Pop';

/**
 * Starting amount (keypad, ₹0 allowed) + the date it was set (shown only; every entry counts, #40). Onboarding (S05): big amount, full-width
 * Next. Settings dialog (S22): `onCancel` given → compact amount, Cancel + Save on the right.
 */
export function BalanceForm({ initialRupees, initialDate, onSave, saveLabel, onCancel, label }: {
  initialRupees: number; initialDate: string; onSave: (rupees: number, startDate: string) => void; saveLabel: string; onCancel?: () => void;
  /** Overrides the amount caption, e.g. "Cash in hand" (#19). */
  label?: string;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  // null until a key is pressed: the amount is then kept as it is, also below zero (after Cash & online is turned off).
  const [amount, setAmount] = useState<string | null>(null);
  const [date, setDate] = useState(initialDate);
  const onKey = useCallback((k: KeypadKey) => setAmount((v) => editKey(v, initialRupees, k)), [initialRupees]);
  const rupees = amount === null ? initialRupees : amount === '' ? 0 : parseRupees(amount);
  const save = () => rupees !== null && onSave(rupees, date);
  const compact = !!onCancel;
  return (
    <View style={styles.gap}>
      <View style={[styles.center, compact ? styles.centerCompact : null]}>
        <Text style={[styles.label, { color: colors.muted, fontFamily: font.semibold }]}>
          {label ?? (compact ? t('balance.opening') : t('balance.today'))}
        </Text>
        <Pop trigger={amount} style={styles.pop}>
          <FitText
            accessibilityLiveRegion="polite"
            style={{ color: colors.ink, fontFamily: font.num.semibold, textAlign: 'center', fontSize: compact ? 40 : 54, letterSpacing: -1, fontVariant: ['tabular-nums'] }}
          >
            {formatBalance(rupees ?? 0)}
          </FitText>
        </Pop>
        {compact && <Text style={[styles.hint, { color: colors.muted, fontFamily: font.regular }]}>{t('balance.openingHint')}</Text>}
        <DateTimeButton mode="date" prefix={t('balance.startDate')} value={istDateTime(date, '12:00')} onChange={(d) => setDate(toISTDate(d))} />
      </View>
      <Keypad onKey={onKey} />
      {compact ? (
        <View style={styles.actions}>
          <Button textColor={colors.primary} onPress={onCancel}>{t('common.cancel')}</Button>
          <ActionButton contentStyle={{ height: 44 }} disabled={rupees === null} onPress={save}>{saveLabel}</ActionButton>
        </View>
      ) : (
        <ActionButton icon="chevron-right" contentStyle={{ flexDirection: 'row-reverse' }} disabled={rupees === null} onPress={save}>{saveLabel}</ActionButton>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pop: { alignSelf: 'stretch' },
  gap: { gap: 16 },
  center: { alignItems: 'center', gap: 12, paddingTop: 18, paddingBottom: 8 },
  centerCompact: { gap: 10, paddingTop: 0, paddingBottom: 0 },
  label: { fontSize: 14 },
  hint: { fontSize: 13, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
});
