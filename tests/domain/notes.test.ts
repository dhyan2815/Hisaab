import { hideNoteJson, parseHiddenNotes, recentNotes } from '../../src/domain/notes';

test('hidden notes: skipped until used again in a newer entry; case-insensitive', () => {
  const e = (note: string, occurredDate: string, createdAt: string) => ({ note, occurredDate, createdAt });
  const hidden = parseHiddenNotes(hideNoteJson(null, ' Chai ', '2026-11-30T10:00:00.000Z'));
  expect(hidden).toEqual({ chai: '2026-11-30T10:00:00.000Z' });
  const old = [e('chai', '2026-11-29', '2026-11-29T08:00:00.000Z'), e('Petrol', '2026-11-28', '2026-11-28T08:00:00.000Z')];
  expect(recentNotes(old, 4, hidden).map((n) => n.note)).toEqual(['Petrol']);
  // A backdated entry saved after hiding still counts as using it again.
  const again = [...old, e('CHAI', '2026-11-20', '2026-11-30T11:00:00.000Z')];
  expect(recentNotes(again, 4, hidden).map((n) => n.note)).toEqual(['chai', 'Petrol']);
});

test('parseHiddenNotes tolerates junk', () => {
  expect(parseHiddenNotes('not json')).toEqual({});
  expect(parseHiddenNotes('[1]')).toEqual({});
  expect(parseHiddenNotes(null)).toEqual({});
  expect(Object.keys(parseHiddenNotes(hideNoteJson('{"a":"x"}', 'B', 'y')))).toEqual(['a', 'b']);
});

test('recentNotes: newest first, skips blanks, dedupes case-insensitively, caps', () => {
  const e = (note: string | null, occurredDate: string) => ({ note, occurredDate });
  const rows = [e('Chai ', '2026-11-29'), e(null, '2026-11-29'), e('  ', '2026-11-28'), e('chai', '2026-11-27'), e('Petrol', '2026-11-26'), e('Auto', '2026-11-25')];
  expect(recentNotes(rows, 2)).toEqual([{ note: 'Chai', date: '2026-11-29' }, { note: 'Petrol', date: '2026-11-26' }]);
  expect(recentNotes([], 4)).toEqual([]);
});
