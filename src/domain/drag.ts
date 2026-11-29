/**
 * Drag-to-reorder maths (#19). Worklets: they run on the UI thread inside gesture callbacks,
 * and as plain functions in tests.
 */

/** Index the dragged row lands on after moving `dy` px from `from`; rounds at half a row, clamped to the list. */
export function dragTarget(from: number, dy: number, rowHeight: number, count: number): number {
  'worklet';
  if (rowHeight <= 0 || count <= 0) return from;
  return Math.min(count - 1, Math.max(0, from + Math.round(dy / rowHeight)));
}

/** How far a non-dragged row at `index` slides while a row moves from `from` to `to`. */
export function shiftFor(index: number, from: number, to: number, rowHeight: number): number {
  'worklet';
  if (from < to && index > from && index <= to) return -rowHeight;
  if (from > to && index >= to && index < from) return rowHeight;
  return 0;
}
