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
