// Money is whole rupees (integers) everywhere: storage, sync, input and display. No decimals.
const RUPEES = /^\d+$/;

/** ₹99,99,99,999 */
export const MAX_RUPEES = 999_999_999;

/** "320" → 320. Digits only; anything else (incl. decimals) → null. */
export function parseRupees(input: string): number | null {
  return RUPEES.test(input) ? Number(input) : null;
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 });

/** "₹1,00,000". Rounds in case a value isn't whole (it always should be). */
export function formatINR(rupees: number): string {
  return inr.format(Math.round(rupees));
}

/** A balance can go below zero: "−₹1,450", with the minus used everywhere else. */
export const formatBalance = (rupees: number): string => (rupees < 0 ? '−' : '') + formatINR(Math.abs(rupees));

export function formatSignedINR(rupees: number, type: 'expense' | 'income'): string {
  return (type === 'expense' ? '−' : '+') + formatINR(rupees);
}

/** Indian grouping of a non-negative integer: 1234567 → "12,34,567". No Intl, so it runs in a worklet. */
/** 124000 → "1,24,000" (en-IN grouping, no ₹). */
export function groupDigits(n: number): string {
  'worklet';
  const s = String(n);
  let head = s.slice(0, -3);
  const tail = s.slice(-3);
  const groups: string[] = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  return groups.length ? `${groups.join(',')},${tail}` : tail;
}

/** Same output as formatINR but plain integer math, so it can run in a Reanimated worklet (no Intl). */
export function formatINRWorklet(rupees: number): string {
  'worklet';
  const r = Math.round(Math.abs(rupees));
  return `${rupees < 0 && r > 0 ? '-' : ''}₹${groupDigits(r)}`;
}

/** 320 → "320": the keypad string for an existing amount. */
export const rupeesToInput = (rupees: number): string => String(Math.round(rupees));

/** Calendar day cells are too narrow for big amounts: from ₹1 lakh they show whole lakhs or crores. */
export function shortRupees(rupees: number): { rupees: number; unit: 'lakh' | 'crore' | null; more: boolean } {
  const [unit, size] = rupees >= 10_000_000 ? (['crore', 10_000_000] as const) : rupees >= 100_000 ? (['lakh', 100_000] as const) : ([null, 1] as const);
  return { unit, rupees: Math.floor(rupees / size), more: rupees % size > 0 };
}

/** Compact cells (calendar): same as formatINR now that amounts are whole. */
export const formatINRWhole = formatINR;

/** Keypad string with en-IN grouping: "124000" → "1,24,000". */
export function groupInput(input: string): string {
  return groupDigits(Number(input || '0'));
}
