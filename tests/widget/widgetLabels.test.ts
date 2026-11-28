import { istDateTime } from '../../src/lib/dates';
import { widgetLabels } from '../../src/widget/widgetData';

test('widget names the IST day and month its amounts are for', () => {
  const late = istDateTime('2026-11-30', '23:50'); // still 30 Nov in IST, 18:20Z
  expect(widgetLabels(late, 'en')).toEqual({ day: '30 Nov', month: 'November' });
  expect(widgetLabels(istDateTime('2026-12-01', '00:05'), 'en')).toEqual({ day: '1 Dec', month: 'December' });
  expect(widgetLabels(late, 'gu')).toEqual({ day: '30 નવે', month: 'નવેમ્બર' });
});
