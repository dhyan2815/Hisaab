const RUPEES = /^\d+(\.\d{1,2})?$/;

/** "320" → 32000, "12.5" → 1250. Integer math only; invalid → null. */
export function parseRupeesToPaise(input: string): number | null {
  if (!RUPEES.test(input)) return null;
  const [whole, frac = ''] = input.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function formatINR(paise: number): string {
  return inr.format(paise / 100);
}

export function formatSignedINR(paise: number, type: 'expense' | 'income'): string {
  return (type === 'expense' ? '−' : '+') + formatINR(paise);
}

/** Same output as formatINR but plain integer math, so it can run in a Reanimated worklet (no Intl). */
export function formatINRWorklet(paise: number): string {
  'worklet';
  const p = Math.round(Math.abs(paise));
  const rupees = String(Math.floor(p / 100));
  const frac = String(p % 100).padStart(2, '0');
  // Indian grouping: last 3 digits, then groups of 2.
  let head = rupees.slice(0, -3);
  const tail = rupees.slice(-3);
  const groups: string[] = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  const int = groups.length ? `${groups.join(',')},${tail}` : tail;
  return `${paise < 0 && p > 0 ? '-' : ''}₹${int}.${frac}`;
}

/** 1250 → "12.5", 32000 → "320": the keypad string for an existing amount. */
export function paiseToInput(paise: number): string {
  const frac = String(paise % 100).padStart(2, '0').replace(/0+$/, '');
  return String(Math.floor(paise / 100)) + (frac ? `.${frac}` : '');
}

const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 });

/** Compact cells (calendar): whole rupees, e.g. "₹1,00,000". */
export function formatINRWhole(paise: number): string {
  return inrWhole.format(Math.round(paise / 100));
}

/** Keypad string with en-IN grouping on the rupee part: "124000.5" → "1,24,000.5". String math only. */
export function groupInput(input: string): string {
  const [whole, frac] = input.split('.');
  const grouped = formatINRWorklet(Number(whole || '0') * 100).slice(1, -3);
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}
