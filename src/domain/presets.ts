import { presetId } from '../lib/ids';
import type { Favorite } from '../db/schema';

/** Favorites the Add sheet can offer: both their category and payment mode still exist (#19). */
export const usableFavorites = (favs: Favorite[], liveCatIds: Set<string>, liveModeIds: Set<string>): Favorite[] =>
  favs.filter((f) => liveCatIds.has(f.categoryId) && liveModeIds.has(f.paymentModeId));

/** Live rows for a picker, plus `keepId` even if deleted, so editing an old entry never silently re-files it. */
export const pickableIds = <T extends { id: string; deletedAt: string | null }>(rows: T[], keepId?: string): T[] =>
  rows.filter((r) => r.deletedAt === null || r.id === keepId);

/** The Add sheet's starting mode: the last used one if it still exists, else the first live mode. */
export const defaultModeId = (lastModeId: string | undefined, liveModes: { id: string }[]): string | undefined =>
  (lastModeId && liveModes.some((m) => m.id === lastModeId) ? lastModeId : liveModes[0]?.id);

/**
 * "Other" (expense and income) is permanent (#19). Matched by its deterministic id, not presetKey: renaming a
 * preset drops its presetKey, and a renamed Other must stay undeletable.
 */
export const isOther = (row: { id: string; userId: string }): boolean =>
  row.id === presetId(row.userId, 'cat:other_expense') || row.id === presetId(row.userId, 'cat:other_income');

export type DeleteState = 'allowed' | 'other' | 'lastMode';

/** What the edit dialog's Delete does for this row: allowed, hidden (Other), or disabled (last payment mode). */
export function deletePlan(row: { id: string; userId: string }, kind: 'category' | 'paymentMode', liveModes: number): DeleteState {
  if (kind === 'category') return isOther(row) ? 'other' : 'allowed';
  return liveModes <= 1 ? 'lastMode' : 'allowed';
}
