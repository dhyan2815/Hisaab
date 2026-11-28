import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Button } from 'react-native-paper';
import { formatISTDate, formatISTTime, IST } from '../lib/dates';

/** Button showing an IST date or time; tapping opens the native picker in IST. */
export function DateTimeButton({ mode, value, onChange, icon }: {
  mode: 'date' | 'time'; value: Date; onChange: (d: Date) => void; icon?: string;
}) {
  const [open, setOpen] = useState(false);
  const onPick = (e: DateTimePickerEvent, d?: Date) => {
    setOpen(false);
    if (e.type === 'set' && d) onChange(d);
  };
  return (
    <>
      <Button mode="outlined" icon={icon ?? (mode === 'date' ? 'calendar' : 'clock-outline')} onPress={() => setOpen(true)}>
        {mode === 'date' ? formatISTDate(value) : formatISTTime(value)}
      </Button>
      {open && <DateTimePicker value={value} mode={mode} timeZoneName={IST} onChange={onPick} />}
    </>
  );
}
