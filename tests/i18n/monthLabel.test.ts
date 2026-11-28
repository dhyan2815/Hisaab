import i18n, { monthLabel, monthShort } from '../../src/i18n';

afterEach(() => i18n.changeLanguage('en'));

test('month labels follow the app language', () => {
  expect(monthLabel('2026-11')).toBe('November 2026');
  expect(monthShort('2026-09')).toBe('Sep');
  i18n.changeLanguage('gu');
  expect(monthLabel('2026-11')).toBe('નવેમ્બર 2026');
  expect(monthShort('2026-09')).toBe('સપ્ટે');
});
