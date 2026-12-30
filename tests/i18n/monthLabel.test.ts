import i18n, { dateLabel, monthLabel, monthShort, periodLabel } from '../../src/i18n';

afterEach(() => i18n.changeLanguage('en'));

test('month labels follow the app language', () => {
  expect(monthLabel('2026-11')).toBe('November 2026');
  expect(monthShort('2026-09')).toBe('Sep');
  i18n.changeLanguage('gu');
  expect(monthLabel('2026-11')).toBe('નવેમ્બર 2026');
  expect(monthShort('2026-09')).toBe('સપ્ટે');
});

test('a period names the months it touches', () => {
  expect(periodLabel('2026-12-01', '2026-12-27')).toBe('December 2026');
  expect(periodLabel('2026-10-01', '2026-12-27')).toBe('Oct – Dec 2026');
  expect(periodLabel('2026-11-15', '2027-01-10')).toBe('Nov 2026 – Jan 2027');
  i18n.changeLanguage('gu');
  expect(periodLabel('2026-12-01', '2026-12-27')).toBe('ડિસેમ્બર 2026');
});

test('a date on screen uses the IST day and the app language', () => {
  const late = new Date('2026-12-25T19:00:00Z'); // 00:30 on the 26th in IST
  expect(dateLabel(late)).toBe('26 Dec 2026');
  i18n.changeLanguage('gu');
  expect(dateLabel(late)).toBe('26 ડિસે 2026');
});
