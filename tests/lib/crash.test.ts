import { scrubEvent } from '../../src/lib/crash';

test('database values never leave the phone', () => {
  const event = scrubEvent({
    type: undefined,
    message: 'save failed: Failed query: insert into entries\nparams: 500,chai',
    exception: { values: [{ value: 'Failed query: insert into entries\nparams: 500,chai' }] },
    extra: { note: 'chai' },
  });
  expect(JSON.stringify(event)).not.toMatch(/chai|500/);
  expect(event.message).toBe('save failed: Failed query');
});
