import { isEmail, isName, phoneDigits, toPhone } from './profile';

/** Where onboarding is: the step list, the current step, and the furthest step reached. */
export type Nav = { steps: readonly string[]; index: number; reached: number; linked: boolean };

/**
 * A step the user may move to (progress bar or arrow): already reached and not the current one.
 * Sign-in stays out once linked: re-entering it would offer a second sign-in (wipe + restart).
 */
export const canJump = (i: number, { steps, index, reached, linked }: Nav) =>
  i >= 0 && i < steps.length && i !== index && i <= reached && !(steps[i] === 'signin' && linked);
export const canGoBack = (n: Nav) => canJump(n.index - 1, n);
/** Only to a step already reached: Next is how the user moves on for the first time. */
export const canGoForward = (n: Nav) => canJump(n.index + 1, n);

type Fields = { name: string; email: string; digits: string };
type Saved = { name: string | null; email: string | null; phone: string | null } | undefined;

/**
 * The account field on this step, edited but not saved: the patch › saves before moving on,
 * 'invalid' (› stays disabled so the edit isn't thrown away), or null when nothing changed.
 */
export function pendingEdit(step: string, f: Fields, saved: Saved) {
  if (step === 'name' && f.name.trim() !== (saved?.name ?? '')) return isName(f.name) ? { name: f.name } : 'invalid';
  if (step === 'email' && f.email.trim() !== (saved?.email ?? '')) return isEmail(f.email) ? { email: f.email } : 'invalid';
  if (step === 'phone' && f.digits !== phoneDigits(saved?.phone ?? null)) {
    const phone = toPhone(f.digits);
    return phone ? { phone } : 'invalid';
  }
  return null;
}
