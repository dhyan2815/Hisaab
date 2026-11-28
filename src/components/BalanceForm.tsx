import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { istDateTime, toISTDate } from '../lib/dates';
import { formatINR, paiseToInput, parseRupeesToPaise } from '../lib/money';
import { Keypad } from './AmountKeypad';
import { DateTimeButton } from './DateTimeButton';
import { keypadReducer, type KeypadKey } from './keypad';

/** Opening balance (keypad, ₹0 allowed) + start date. Used by onboarding and Settings. */
export function BalanceForm({ initialPaise, initialDate, onSave, saveLabel }: {
  initialPaise: number; initialDate: string; onSave: (paise: number, startDate: string) => void; saveLabel: string;
}) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState(initialPaise > 0 ? paiseToInput(initialPaise) : '');
  const [date, setDate] = useState(initialDate);
  const onKey = useCallback((k: KeypadKey) => setAmount((v) => keypadReducer(v, k)), []);
  const paise = amount === '' ? 0 : parseRupeesToPaise(amount); // trailing "12." → null → Save disabled
  return (
    <View style={styles.gap}>
      <Text variant="labelLarge">{t('balance.opening')}</Text>
      <Text variant="displaySmall" accessibilityLiveRegion="polite">{formatINR(paise ?? 0)}</Text>
      <Text variant="labelLarge">{t('balance.startDate')}</Text>
      <DateTimeButton mode="date" value={istDateTime(date, '12:00')} onChange={(d) => setDate(toISTDate(d))} />
      <Keypad onKey={onKey} />
      <Button mode="contained" disabled={paise === null} onPress={() => paise !== null && onSave(paise, date)}>{saveLabel}</Button>
    </View>
  );
}

const styles = StyleSheet.create({ gap: { gap: 8 } });
