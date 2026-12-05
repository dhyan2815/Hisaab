import { useMemo } from 'react';
import { balanceAt, balanceOn } from '../domain/balance';
import type { Pot } from '../domain/pots';
import { useLiveEntries, useLivePaymentModesWithDeleted, useLiveSettings, useLiveTransfers } from './DbProvider';

const NONE = { from: '9999-12-31' }; // matches nothing: no rows loaded when tracking is off

/** Live closing balance at the end of IST day `upTo` for a pot (or both); null when not shown. */
export function useBalanceAt(upTo: string, pot: Pot | 'all' = 'all'): number | null {
  const s = useLiveSettings();
  const modes = useLivePaymentModesWithDeleted();
  // Every entry up to the day counts, even ones dated before the start date (#40).
  const range = balanceOn(s) ? { to: upTo } : NONE;
  const entries = useLiveEntries(range);
  const transfers = useLiveTransfers(s.potsEnabled ? range : NONE);
  return useMemo(() => balanceAt(s, modes, entries, transfers, pot, upTo), [s, modes, entries, transfers, pot, upTo]);
}
