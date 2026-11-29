import type { Entry } from '../db/schema';

/** Distinct non-empty notes, newest first (entries arrive newest first), trimmed, case-insensitive dedupe. */
export function recentNotes(entries: Pick<Entry, 'note' | 'occurredDate'>[], max: number): { note: string; date: string }[] {
  const seen = new Set<string>();
  const out: { note: string; date: string }[] = [];
  for (const e of entries) {
    const note = e.note?.trim();
    if (!note || seen.has(note.toLowerCase())) continue;
    seen.add(note.toLowerCase());
    out.push({ note, date: e.occurredDate });
    if (out.length === max) break;
  }
  return out;
}
