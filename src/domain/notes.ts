import type { Entry } from '../db/schema';

/** Notes hidden from Recent: lowercased note → ISO time it was hidden (settings.hiddenNotes, JSON). */
export type HiddenNotes = Record<string, string>;

export function parseHiddenNotes(json: string | null | undefined): HiddenNotes {
  try {
    const v = json ? JSON.parse(json) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {}; // a corrupt value just hides nothing
  }
}

/** The settings value after hiding `note` at `at`. */
export const hideNoteJson = (json: string | null | undefined, note: string, at: string): string =>
  JSON.stringify({ ...parseHiddenNotes(json), [note.trim().toLowerCase()]: at });

/**
 * Distinct non-empty notes, newest first (entries arrive newest first), trimmed, case-insensitive dedupe.
 * A hidden note is skipped unless some entry with it was created after it was hidden ("used again").
 */
export function recentNotes(
  entries: (Pick<Entry, 'note' | 'occurredDate'> & Partial<Pick<Entry, 'createdAt'>>)[],
  max: number,
  hidden: HiddenNotes = {},
): { note: string; date: string }[] {
  const usedAgain = new Set<string>();
  for (const e of entries) {
    const k = e.note?.trim().toLowerCase();
    if (k && hidden[k] && e.createdAt && e.createdAt > hidden[k]) usedAgain.add(k);
  }
  const seen = new Set<string>();
  const out: { note: string; date: string }[] = [];
  for (const e of entries) {
    const note = e.note?.trim();
    const k = note?.toLowerCase();
    if (!note || !k || seen.has(k) || (hidden[k] && !usedAgain.has(k))) continue;
    seen.add(k);
    out.push({ note, date: e.occurredDate });
    if (out.length === max) break;
  }
  return out;
}
