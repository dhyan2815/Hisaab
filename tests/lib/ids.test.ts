import { newId, presetId } from '../../src/lib/ids';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('presetId is deterministic per user+key', () => {
  expect(presetId('u1', 'cat:food')).toBe(presetId('u1', 'cat:food'));
  expect(presetId('u1', 'cat:food')).not.toBe(presetId('u2', 'cat:food'));
  expect(presetId('u1', 'cat:food')).toMatch(UUID);
});

test('newId is a unique uuid', () => {
  expect(newId()).toMatch(UUID);
  expect(newId()).not.toBe(newId());
});
