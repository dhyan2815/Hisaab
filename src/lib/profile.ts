/** Same rules as the server (server/lib/account.ts parseProfile). */
export const NAME_MAX = 60;
export const isName = (s: string) => s.trim().length > 0 && s.trim().length <= NAME_MAX;
export const isEmail = (s: string) => s.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
/** The 10 digits typed after the fixed +91 → E.164, or null when not exactly 10 digits. */
export const toPhone = (digits: string) => (/^\d{10}$/.test(digits) ? `+91${digits}` : null);
/** E.164 → the 10 digits shown after +91. */
export const phoneDigits = (phone: string | null) => (phone?.startsWith('+91') ? phone.slice(3) : '');
/** "Aarav Shah" → "AS": the first letter of the first two words, whatever the script. */
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase();
