import type { TransferInput } from '../db/repo/transfers';
import { parseRupeesToPaise } from '../lib/money';
import type { Pot } from './pots';

export const otherPot = (p: Pot): Pot => (p === 'cash' ? 'online' : 'cash');

/** Move money Save (#19): the transfer to write, or null while the amount is empty or zero (Save disabled). */
export function transferInput(amount: string, fromPot: Pot, occurredAt: Date, note: string): TransferInput | null {
  const amountPaise = parseRupeesToPaise(amount);
  if (!amountPaise) return null;
  return { fromPot, toPot: otherPot(fromPot), amountPaise, occurredAt, note: note.trim() || null };
}
