import type { EntryFilter } from '../db/repo/entries';
import type { PaymentMode } from '../db/schema';

export type Pot = 'cash' | 'online';
export const POTS: readonly Pot[] = ['cash', 'online'];

/** A mode's pot: the user's pick, else Cash for the cash preset and Online for everything else (credit card included). */
export const potOf = (m: Pick<PaymentMode, 'pot' | 'presetKey'>): Pot =>
  m.pot ?? (m.presetKey === 'cash' ? 'cash' : 'online');

/** Ids of the modes in `pot`, deleted ones included, so old entries still filter into their pot. */
export const modeIdsForPot = (modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[], pot: Pot): string[] =>
  modes.filter((m) => potOf(m) === pot).map((m) => m.id);

/** Narrow a filter to one pot. A pot with no matching modes yields an id that matches nothing, never "unfiltered". */
export function applyPot(f: EntryFilter, pot: Pot | 'all', modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[]): EntryFilter {
  if (pot === 'all') return f;
  let ids = modeIdsForPot(modes, pot);
  if (f.paymentModeIds?.length) ids = ids.filter((id) => f.paymentModeIds!.includes(id));
  return { ...f, paymentModeIds: ids.length ? ids : ['__none__'] };
}
