import type { Entry, PaymentMode, Transfer } from '../db/schema';
import { potOf, type Pot } from './pots';

/** Opening + Σ income − Σ expense, counting entries on/after startDate (IST dates compare as strings). */
export function computeBalance(
  openingPaise: number,
  startDate: string,
  entries: Pick<Entry, 'type' | 'amountPaise' | 'occurredDate'>[],
): number {
  let total = openingPaise;
  for (const e of entries) {
    if (e.occurredDate < startDate) continue;
    total += e.type === 'income' ? e.amountPaise : -e.amountPaise;
  }
  return total;
}

export type PotOpenings = { cashOpeningPaise: number; cashStartDate: string; onlineOpeningPaise: number; onlineStartDate: string };

/**
 * Per-pot balance (#19): opening(p) + income(p) − expense(p) − transfers out of p + transfers into p,
 * each counted only on/after p's own start date. Integer paise; total = cash + online.
 */
export function computePotBalances(
  s: PotOpenings,
  modes: Pick<PaymentMode, 'id' | 'pot' | 'presetKey'>[],
  entries: Pick<Entry, 'type' | 'amountPaise' | 'occurredDate' | 'paymentModeId'>[],
  transfers: Pick<Transfer, 'fromPot' | 'toPot' | 'amountPaise' | 'occurredDate'>[],
): { cash: number; online: number; total: number } {
  const bal: Record<Pot, number> = { cash: s.cashOpeningPaise, online: s.onlineOpeningPaise };
  const start: Record<Pot, string> = { cash: s.cashStartDate, online: s.onlineStartDate };
  const potById = new Map(modes.map((m) => [m.id, potOf(m)]));
  for (const e of entries) {
    const p = potById.get(e.paymentModeId) ?? 'online';
    if (e.occurredDate >= start[p]) bal[p] += e.type === 'income' ? e.amountPaise : -e.amountPaise;
  }
  for (const t of transfers) {
    if (t.occurredDate >= start[t.fromPot]) bal[t.fromPot] -= t.amountPaise;
    if (t.occurredDate >= start[t.toPot]) bal[t.toPot] += t.amountPaise;
  }
  return { cash: bal.cash, online: bal.online, total: bal.cash + bal.online };
}

/** First "Set up cash & online": online starts from today's single total (keypad can't enter < 0), cash from ₹0. */
export const potSetupDefaults = (currentTotalPaise: number | null, today: string): PotOpenings => ({
  onlineOpeningPaise: Math.max(0, currentTotalPaise ?? 0), onlineStartDate: today, cashOpeningPaise: 0, cashStartDate: today,
});

type PotSettings = {
  potsEnabled: number | null; balanceEnabled: number; openingBalancePaise: number; balanceStartDate: string | null;
  cashOpeningPaise: number | null; cashStartDate: string | null; onlineOpeningPaise: number | null; onlineStartDate: string | null;
};

/**
 * The pot openings to show balances from, or null when pot or balance tracking is off.
 * Pots switched on but never set up (e.g. balance turned on after pots, so the setup dialog never showed):
 * the single opening counts as Online and Cash starts at ₹0, both from the balance start date, so the split
 * and the per-pot numbers still show and the total equals the single balance.
 */
export function potOpenings(s: PotSettings): PotOpenings | null {
  if (!s.potsEnabled || !s.balanceEnabled) return null;
  const { cashOpeningPaise: c, cashStartDate: cd, onlineOpeningPaise: o, onlineStartDate: od } = s;
  if (c != null && cd && o != null && od) return { cashOpeningPaise: c, cashStartDate: cd, onlineOpeningPaise: o, onlineStartDate: od };
  if (!s.balanceStartDate) return null;
  return { cashOpeningPaise: 0, cashStartDate: s.balanceStartDate, onlineOpeningPaise: s.openingBalancePaise, onlineStartDate: s.balanceStartDate };
}
