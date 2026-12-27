import i18n from '../../src/i18n';

test('counts use the singular for one', async () => {
  await i18n.changeLanguage('en');
  expect(i18n.t('settings.budgetOverallPlus', { count: 1 })).toBe('Overall + 1 category');
  expect(i18n.t('settings.budgetOverallPlus', { count: 2 })).toBe('Overall + 2 categories');
  expect(i18n.t('settings.budgetCount', { count: 1 })).toBe('1 category');
  expect(i18n.t('settings.modeCount', { count: 1 })).toBe('1 mode');
  expect(i18n.t('settings.modeCount', { count: 5 })).toBe('5 modes');
  expect(i18n.t('export.entries', { count: 1 })).toBe('1 entry');
});
