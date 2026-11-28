import { useState } from 'react';
import { Button } from 'react-native-paper';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../lib/dates';
import { IstDatePicker, IstTimePicker } from './IstPickers';

/** Button showing an IST date or time; tapping opens the Paper picker in IST. */
export function DateTimeButton({ mode, value, onChange, icon }: {
  mode: 'date' | 'time'; value: Date; onChange: (d: Date) => void; icon?: string;
}) {
  const [open, setOpen] = useState(false);
  const day = toISTDate(value);
  const hhmm = toISTHourMinute(value);
  const close = () => setOpen(false);
  return (
    <>
      <Button mode="outlined" icon={icon ?? (mode === 'date' ? 'calendar' : 'clock-outline')} onPress={() => setOpen(true)}>
        {mode === 'date' ? formatISTDate(value) : formatISTTime(value)}
      </Button>
      {mode === 'date' ? (
        <IstDatePicker visible={open} value={day} onDismiss={close} onConfirm={(d) => { close(); onChange(istDateTime(d, hhmm)); }} />
      ) : (
        <IstTimePicker visible={open} value={hhmm} onDismiss={close} onConfirm={(t) => { close(); onChange(istDateTime(day, t)); }} />
      )}
    </>
  );
}
