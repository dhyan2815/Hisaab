import { recentNotes } from '../../src/domain/notes';

test('recentNotes: newest first, skips blanks, dedupes case-insensitively, caps', () => {
  const e = (note: string | null, occurredDate: string) => ({ note, occurredDate });
  const rows = [e('Chai ', '2026-11-29'), e(null, '2026-11-29'), e('  ', '2026-11-28'), e('chai', '2026-11-27'), e('Petrol', '2026-11-26'), e('Auto', '2026-11-25')];
  expect(recentNotes(rows, 2)).toEqual([{ note: 'Chai', date: '2026-11-29' }, { note: 'Petrol', date: '2026-11-26' }]);
  expect(recentNotes([], 4)).toEqual([]);
});
