/**
 * Move `id` one step (dir -1 up, +1 down) in an already-sorted list.
 * Returns only the rows whose sortOrder must change, renumbered 0..n-1 so ties can't stall a move.
 */
export function reorder(rows: { id: string; sortOrder: number }[], id: string, dir: -1 | 1): { id: string; sortOrder: number }[] {
  const ids = rows.map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return [];
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return ids
    .map((rid, sortOrder) => ({ id: rid, sortOrder }))
    .filter((r, k) => rows.find((x) => x.id === r.id)!.sortOrder !== k);
}

/**
 * Drag-and-drop (#19): move the row at `from` to `to` in an already-sorted list. Returns only the rows whose
 * sortOrder must change, renumbered 0..n-1 (so gaps left by deletes close up). Out-of-range or equal → [].
 */
export function moveTo(rows: { id: string; sortOrder: number }[], from: number, to: number): { id: string; sortOrder: number }[] {
  if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) return [];
  const ids = rows.map((r) => r.id);
  ids.splice(to, 0, ids.splice(from, 1)[0]);
  return ids.map((id, sortOrder) => ({ id, sortOrder })).filter((r, k) => rows.find((x) => x.id === r.id)!.sortOrder !== k);
}
