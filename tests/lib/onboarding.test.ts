import { canGoBack, canGoForward, canJump, pendingEdit } from '../../src/lib/onboarding';

const steps = ['signin', 'name', 'email', 'phone', 'language', 'balance', 'reminder'];
const nav = (index: number, reached = index, linked = true) => ({ steps, index, reached, linked });

test('back is off on the first step', () => {
  expect(canGoBack({ steps: ['language', 'balance'], index: 0, reached: 1, linked: false })).toBe(false);
});

test('back never re-enters sign-in once linked', () => {
  expect(canGoBack(nav(1, 4))).toBe(false);
  expect(canGoBack(nav(1, 4, false))).toBe(true);
  expect(canGoBack(nav(4))).toBe(true);
});

test('forward only to a step already reached', () => {
  expect(canGoForward(nav(4))).toBe(false); // furthest step: Next moves on
  expect(canGoForward(nav(1, 4))).toBe(true);
  expect(canGoForward(nav(6))).toBe(false); // last step
});

test('canJump excludes the current step and out-of-range', () => {
  expect(canJump(3, nav(3))).toBe(false);
  expect(canJump(-1, nav(3))).toBe(false);
  expect(canJump(7, nav(6))).toBe(false);
});

describe('pendingEdit', () => {
  const saved = { name: 'Asha', email: 'a@b.co', phone: '+919876543210' };
  const f = { name: 'Asha', email: 'a@b.co', digits: '9876543210' };

  test('nothing changed', () => {
    for (const s of ['name', 'email', 'phone', 'language']) expect(pendingEdit(s, f, saved)).toBeNull();
    expect(pendingEdit('name', { ...f, name: ' Asha ' }, saved)).toBeNull(); // saved trimmed
  });

  test('valid edit is the patch to save', () => {
    expect(pendingEdit('name', { ...f, name: 'Ashaa' }, saved)).toEqual({ name: 'Ashaa' });
    expect(pendingEdit('email', { ...f, email: 'x@y.in' }, saved)).toEqual({ email: 'x@y.in' });
    expect(pendingEdit('phone', { ...f, digits: '9000000000' }, saved)).toEqual({ phone: '+919000000000' });
  });

  test('invalid edit blocks forward', () => {
    expect(pendingEdit('name', { ...f, name: '  ' }, saved)).toBe('invalid');
    expect(pendingEdit('email', { ...f, email: 'nope' }, saved)).toBe('invalid');
    expect(pendingEdit('phone', { ...f, digits: '98' }, saved)).toBe('invalid');
  });

  test('other steps ignore field edits', () => {
    expect(pendingEdit('language', { ...f, name: '' }, saved)).toBeNull();
  });
});
