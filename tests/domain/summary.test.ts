import { buildMonthlySummary, nextSummaryTrigger, summaryTriggerFor } from '../../src/domain/summary';
import i18n from '../../src/i18n';

test('summary text, exactly: no amounts and no category (#103)', () => {
  expect(buildMonthlySummary('2026-12', i18n.getFixedT('en'))).toEqual({ title: 'December summary', body: 'Your whole month, in one glance.' });
  expect(buildMonthlySummary('2026-12', i18n.getFixedT('gu'))).toEqual({ title: 'ડિસેમ્બર સારાંશ', body: 'આખા મહિનાનો હિસાબ, એક નજરમાં.' });
});

test('nextSummaryTrigger = 1st of next IST month, 09:00 IST', () => {
  expect(nextSummaryTrigger(new Date('2026-11-30T20:00:00Z')).toISOString()).toBe('2027-01-01T03:30:00.000Z');
  expect(nextSummaryTrigger(new Date('2026-11-28T08:00:00Z')).toISOString()).toBe('2026-12-01T03:30:00.000Z');
  expect(summaryTriggerFor('2026-12').toISOString()).toBe('2027-01-01T03:30:00.000Z');
});
