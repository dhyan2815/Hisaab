import type { Entry, PaymentMode, Transfer } from '../db/schema';
import { potOf, type Pot } from './pots';

/** Opening + Σ income − Σ expense, counting entries on/after startDate (IST dates compare as strings). */
export function computeBalance(
  openingRupees: number,
  startDate: string,
  entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>[],
): number {
  let total = openingRupees;
  for (const e of entries) {
    if (e.occurredDate < startDate) continue;
    total += e.type === 'income' ? e.amountRupees : -e.amountRupees;
  }
  return total;
}

export type PotOpenings = { cashOpeningRupees: number; cashStartDate: string; onlineOpeningRupees: number; onlineStartDate: string };

/**
 * Per-pot balance (#19): opening(p) + income(p) − expense(p) − transfers out of p + transfers into p,
 * each counted only on/after p's own start date. Integer rupees; total = cash + online.
 */
export function computePotBalances(
  s: PotOpenings,
  modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[],
  entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate' | 'paymentModeId'>[],
  transfers: Pick<Transfer, 'fromPot' | 'toPot' | 'amountRupees' | 'occurredDate'>[],
): { cash: number; online: number; total: number } {
  const bal: Record<Pot, number> = { cash: s.cashOpeningRupees, online: s.onlineOpeningRupees };
  const start: Record<Pot, string> = { cash: s.cashStartDate, online: s.onlineStartDate };
  const potById = new Map(modes.map((m) => [m.id, potOf(m)]));
  for (const e of entries) {
    const p = potById.get(e.paymentModeId) ?? 'online';
    if (e.occurredDate >= start[p]) bal[p] += e.type === 'income' ? e.amountRupees : -e.amountRupees;
  }
  for (const t of transfers) {
    if (t.occurredDate >= start[t.fromPot]) bal[t.fromPot] -= t.amountRupees;
    if (t.occurredDate >= start[t.toPot]) bal[t.toPot] += t.amountRupees;
  }
  return { cash: bal.cash, online: bal.online, total: bal.cash + bal.online };
}

/** "Set up cash & online" prefill: the last saved split, else ₹0 / today for both. The single balance is ignored. */
export function potSetupInitial(s: PotSettings, today: string): PotOpenings {
  const { cashOpeningRupees: c, cashStartDate: cd, onlineOpeningRupees: o, onlineStartDate: od } = s;
  if (c != null && cd && o != null && od) return { cashOpeningRupees: c, cashStartDate: cd, onlineOpeningRupees: o, onlineStartDate: od };
  return { cashOpeningRupees: 0, cashStartDate: today, onlineOpeningRupees: 0, onlineStartDate: today };
}

/**
 * Saving the cash & online prompt turns both Track balance and pots on, and keeps the single balance in sync:
 * Cash + Online from the earlier date (Home needs a start date; it's also the base if pots go off).
 */
export const potSetupPatch = (o: PotOpenings) => ({
  balanceEnabled: 1, potsEnabled: 1, ...o,
  openingBalanceRupees: o.cashOpeningRupees + o.onlineOpeningRupees,
  balanceStartDate: o.cashStartDate < o.onlineStartDate ? o.cashStartDate : o.onlineStartDate,
});

/**
 * Pots switched off: a single opening dated `today` that keeps Home's balance at `totalRupees`. Entries dated today
 * or later are already in the total and computeBalance adds them again, so they come off the opening.
 */
export const carryOpening = (totalRupees: number, today: string, entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>[]) =>
  totalRupees - computeBalance(0, today, entries);

type PotSettings = {
  potsEnabled: number | null; balanceEnabled: number; openingBalanceRupees: number; balanceStartDate: string | null;
  cashOpeningRupees: number | null; cashStartDate: string | null; onlineOpeningRupees: number | null; onlineStartDate: string | null;
};

/**
 * The pot openings to show balances from, or null when pot or balance tracking is off.
 * Pots switched on but never set up (e.g. balance turned on after pots, so the setup dialog never showed):
 * the single opening counts as Online and Cash starts at ₹0, both from the balance start date, so the split
 * and the per-pot numbers still show and the total equals the single balance.
 */
export function potOpenings(s: PotSettings): PotOpenings | null {
  if (!s.potsEnabled || !s.balanceEnabled) return null;
  const { cashOpeningRupees: c, cashStartDate: cd, onlineOpeningRupees: o, onlineStartDate: od } = s;
  if (c != null && cd && o != null && od) return { cashOpeningRupees: c, cashStartDate: cd, onlineOpeningRupees: o, onlineStartDate: od };
  if (!s.balanceStartDate) return null;
  return { cashOpeningRupees: 0, cashStartDate: s.balanceStartDate, onlineOpeningRupees: s.openingBalanceRupees, onlineStartDate: s.balanceStartDate };
}

/** The first IST day balances count from (earliest pot start), or null when balance tracking is off. */
export function balanceStart(s: PotSettings): string | null {
  const o = potOpenings(s);
  if (o) return o.cashStartDate < o.onlineStartDate ? o.cashStartDate : o.onlineStartDate;
  return s.balanceEnabled && s.balanceStartDate ? s.balanceStartDate : null;
}

/**
 * Closing balance at the end of IST day `upTo` (everything when undefined), for one pot or both.
 * null = not shown: tracking is off, or `upTo` is before that balance started counting.
 * With pots off, `pot` is ignored and the single balance is used.
 */
export function balanceAt(
  s: PotSettings,
  modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[],
  entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate' | 'paymentModeId'>[],
  transfers: Pick<Transfer, 'fromPot' | 'toPot' | 'amountRupees' | 'occurredDate'>[],
  pot: Pot | 'all',
  upTo?: string,
): number | null {
  const until = <T extends { occurredDate: string }>(xs: T[]) => (upTo ? xs.filter((x) => x.occurredDate <= upTo) : xs);
  const o = potOpenings(s);
  if (o) {
    const start = pot === 'all' ? balanceStart(s)! : pot === 'cash' ? o.cashStartDate : o.onlineStartDate;
    if (upTo && upTo < start) return null;
    const b = computePotBalances(o, modes, until(entries), until(transfers));
    return pot === 'all' ? b.total : b[pot];
  }
  const start = balanceStart(s);
  if (!start || (upTo && upTo < start)) return null;
  return computeBalance(s.openingBalanceRupees, start, until(entries));
}
