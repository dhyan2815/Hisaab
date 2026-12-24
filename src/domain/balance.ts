import type { Entry, PaymentMode } from '../db/schema';
import { addDays } from '../lib/dates';
import { potOf, type Pot } from './pots';

/**
 * Starting amount + Σ income − Σ expense. Every entry counts, whatever its date (#40): the start date is only
 * shown next to the amount and never filters entries out.
 */
export function computeBalance(openingRupees: number, entries: Pick<Entry, 'type' | 'amountRupees'>[]): number {
  let total = openingRupees;
  for (const e of entries) total += e.type === 'income' ? e.amountRupees : -e.amountRupees;
  return total;
}

export type PotOpenings = { cashOpeningRupees: number; cashStartDate: string; onlineOpeningRupees: number; onlineStartDate: string };

export type PotBalances = { cash: number; online: number; total: number; in: Record<Pot, number>; out: Record<Pot, number> };

/**
 * Per-pot balance (#19): opening(p) + income(p) − expense(p), with each pot's income and expense totals
 * (Home's Cash / Online rows). Every entry counts, whatever its date (#40).
 * Integer rupees; total = cash + online.
 */
export function computePotBalances(
  s: PotOpenings,
  modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[],
  entries: Pick<Entry, 'type' | 'amountRupees' | 'paymentModeId'>[],
): PotBalances {
  const inR: Record<Pot, number> = { cash: 0, online: 0 };
  const outR: Record<Pot, number> = { cash: 0, online: 0 };
  const potById = new Map(modes.map((m) => [m.id, potOf(m)]));
  for (const e of entries) {
    const p = potById.get(e.paymentModeId) ?? 'online';
    if (e.type === 'income') inR[p] += e.amountRupees;
    else outR[p] += e.amountRupees;
  }
  const cash = s.cashOpeningRupees + inR.cash - outR.cash;
  const online = s.onlineOpeningRupees + inR.online - outR.online;
  return { cash, online, total: cash + online, in: inR, out: outR };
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
 * Pots switched off: a single starting amount that keeps Home's balance at `totalRupees`. Every entry is already in
 * the total and computeBalance adds them all again, so their net comes off the starting amount.
 */
export const carryOpening = (totalRupees: number, entries: Pick<Entry, 'type' | 'amountRupees'>[]) =>
  totalRupees - computeBalance(0, entries);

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

/** Whether a balance is shown at all: tracking on and a starting amount saved (single or per pot). */
export const balanceOn = (s: PotSettings): boolean => !!potOpenings(s) || (!!s.balanceEnabled && !!s.balanceStartDate);

/**
 * Closing balance at the end of IST day `upTo` (everything when undefined), for one pot or both: the starting
 * amount plus every entry up to and including that day, even days before the start date (#40).
 * null = not shown: tracking is off. With pots off, `pot` is ignored and the single balance is used.
 */
export function balanceAt(
  s: PotSettings,
  modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[],
  entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate' | 'paymentModeId'>[],
  pot: Pot | 'all',
  upTo?: string,
): number | null {
  const shown = upTo ? entries.filter((x) => x.occurredDate <= upTo) : entries;
  const o = potOpenings(s);
  if (o) {
    const b = computePotBalances(o, modes, shown);
    return pot === 'all' ? b.total : b[pot];
  }
  return balanceOn(s) ? computeBalance(s.openingBalanceRupees, shown) : null;
}

const TREND_DAYS = 30;

/**
 * Closing balance of each of the last 30 IST days, oldest first, for the line on Home's wallet. Walked back from the
 * balance shown, so the last point always equals it: future-dated entries, already counted there (#40), fall on today.
 */
export function balanceTrend(balance: number, entries: Pick<Entry, 'type' | 'amountRupees' | 'occurredDate'>[], today: string): number[] {
  const first = addDays(today, 1 - TREND_DAYS);
  const net = new Map<string, number>();
  for (const e of entries) {
    if (e.occurredDate <= first) continue;
    const day = e.occurredDate > today ? today : e.occurredDate;
    net.set(day, (net.get(day) ?? 0) + (e.type === 'income' ? e.amountRupees : -e.amountRupees));
  }
  const points = [balance];
  for (let day = today; day > first; day = addDays(day, -1)) points.push(points[points.length - 1] - (net.get(day) ?? 0));
  return points.reverse();
}

/**
 * Share of money in, as a percent, for Home's Today bar: in / (in + out). null when nothing moved, 0 or 100 when
 * only one side did; otherwise kept within 4–96 so both colours show. The amounts beside the bar stay exact.
 */
export function flowShare(inRupees: number, outRupees: number): number | null {
  if (!inRupees && !outRupees) return null;
  if (!inRupees || !outRupees) return inRupees ? 100 : 0;
  return Math.min(96, Math.max(4, (inRupees / (inRupees + outRupees)) * 100));
}
