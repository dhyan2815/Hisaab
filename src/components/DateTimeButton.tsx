import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../lib/dates';
import { useT } from '../theme/theme';
import { IstDatePicker, IstTimePicker } from './IstPickers';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Shows an IST date or time; tapping opens the picker in IST. `pill` = outlined 40 dp pill with a
 * chevron, `link` = primary text. `prefix` goes before the value ("Counting from 1 Nov 2026").
 * `renderTrigger` replaces the trigger entirely (e.g. the big reminder time tile).
 */
export function DateTimeButton({ mode, value, onChange, icon, variant = 'pill', prefix, display, renderTrigger }: {
  mode: 'date' | 'time'; value: Date; onChange: (d: Date) => void; icon?: string;
  variant?: 'pill' | 'link'; prefix?: string; display?: string; renderTrigger?: (label: string, open: () => void) => ReactNode;
}) {
  const { colors, font } = useT();
  const [open, setOpen] = useState(false);
  const day = toISTDate(value);
  const hhmm = toISTHourMinute(value);
  const close = () => setOpen(false);
  const label = mode === 'date' ? formatISTDate(value) : formatISTTime(value);
  const text = display ?? (prefix ? `${prefix} ${label}` : label);
  const ic = (icon ?? (mode === 'date' ? 'calendar-blank-outline' : 'clock-outline')) as Icon;
  const fg = variant === 'link' ? colors.primary : colors.ink;
  return (
    <>
      {renderTrigger ? renderTrigger(label, () => setOpen(true)) : (
        <TouchableRipple
          accessibilityRole="button"
          borderless
          onPress={() => setOpen(true)}
          style={[styles.pill, variant === 'pill' && { borderColor: colors.outline, borderWidth: 1, backgroundColor: colors.surface }]}
        >
          <View style={styles.row}>
            <MaterialCommunityIcons name={ic} size={18} color={fg} />
            <Text style={{ color: fg, fontSize: 14, fontFamily: font.semibold }}>{text}</Text>
            {variant === 'pill' && <MaterialCommunityIcons name="chevron-down" size={16} color={fg} />}
          </View>
        </TouchableRipple>
      )}
      {mode === 'date' ? (
        <IstDatePicker visible={open} value={day} onDismiss={close} onConfirm={(d) => { close(); onChange(istDateTime(d, hhmm)); }} />
      ) : (
        <IstTimePicker visible={open} value={hhmm} onDismiss={close} onConfirm={(t) => { close(); onChange(istDateTime(day, t)); }} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', height: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
