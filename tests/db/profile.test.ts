import { getProfile, profileComplete, restoreProfile, saveProfile } from '../../src/db/repo/profile';
import { phoneDigits, toPhone } from '../../src/lib/profile';
import { createTestDb } from './testDb';

const U = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('profile repo', () => {
  it('saves one field at a time, trimmed and dirty; complete once name and email are saved', () => {
    const db = createTestDb();
    expect(profileComplete(getProfile(db, U))).toBe(false);
    saveProfile(db, U, { name: '  Asha ' });
    expect(getProfile(db, U)).toMatchObject({ name: 'Asha', email: null, phone: null, dirty: 1 });
    expect(profileComplete(getProfile(db, U))).toBe(false); // Skip at the phone step stays disabled
    saveProfile(db, U, { email: 'asha@example.com' });
    expect(getProfile(db, U)).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(profileComplete(getProfile(db, U))).toBe(true);
    saveProfile(db, U, { phone: '+919876543210' });
    saveProfile(db, U, { phone: null });
    expect(getProfile(db, U)).toMatchObject({ name: 'Asha', phone: null });
  });

  it.each([[{ name: '' }], [{ name: 'x'.repeat(61) }], [{ email: 'nope' }], [{ phone: '9876543210' }], [{ name: null }]])('rejects %j', (p) => {
    expect(() => saveProfile(createTestDb(), U, p as never)).toThrow();
  });

  it('restores the server copy clean (no re-push)', () => {
    const db = createTestDb();
    restoreProfile(db, U, { name: 'Asha', email: 'a@b.co', phone: null });
    expect(getProfile(db, U)).toMatchObject({ name: 'Asha', email: 'a@b.co', dirty: 0 });
  });
});

test('phone helpers: 10 digits after +91', () => {
  expect(toPhone('9876543210')).toBe('+919876543210');
  expect(toPhone('987654321')).toBeNull();
  expect(toPhone('98765432100')).toBeNull();
  expect(phoneDigits('+919876543210')).toBe('9876543210');
  expect(phoneDigits(null)).toBe('');
});
