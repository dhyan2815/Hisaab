import { useMemo } from 'react';
import { balanceAt, balanceOn } from '../domain/balance';
import type { Pot } from '../domain/pots';
import { NO_ENTRIES, useLivePaymentModesWithDeleted, useLiveSettings, useLiveSums } from './DbProvider';

/** Live closing balance at the end of IST day `upTo` for a pot (or both); null when not shown. */
export function useBalanceAt(upTo: string, pot: Pot | 'all' = 'all'): number | null {
  const s = useLiveSettings();
  const modes = useLivePaymentModesWithDeleted();
  // Every entry up to the day counts, even ones dated before the start date (#40).
  const sums = useLiveSums(balanceOn(s) ? { to: upTo } : NO_ENTRIES);
  return useMemo(() => balanceAt(s, modes, sums, pot), [s, modes, sums, pot]);
}
