import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { msUntilNextISTMidnight, toISTDate } from '../lib/dates';

/** Today's IST date; rolls over at IST midnight and when the app returns to the foreground. */
export function useISTToday(): string {
  const [today, setToday] = useState(() => toISTDate(new Date()));
  useEffect(() => {
    const refresh = () => setToday(toISTDate(new Date()));
    const timer = setTimeout(refresh, msUntilNextISTMidnight(new Date()) + 1000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [today]);
  return today;
}
