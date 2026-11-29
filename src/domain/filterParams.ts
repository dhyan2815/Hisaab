import type { EntryFilter } from '../db/repo/entries';

type Params = Record<string, string | string[] | undefined>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const INT = /^\d+$/;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(',') : v);
const list = (v: string | string[] | undefined) => {
  const ids = (one(v) ?? '').split(',').filter(Boolean);
  return ids.length ? ids : undefined;
};

/** URL params → EntryFilter. Anything malformed is dropped, never trusted. */
export function filterFromParams(p: Params): EntryFilter {
  const from = one(p.from);
  const to = one(p.to);
  const type = one(p.type);
  const text = one(p.text);
  const min = one(p.minRupees);
  const max = one(p.maxRupees);
  const f: EntryFilter = {
    from: from && DATE.test(from) ? from : undefined,
    to: to && DATE.test(to) ? to : undefined,
    type: type === 'expense' || type === 'income' ? type : undefined,
    categoryIds: list(p.categoryIds),
    paymentModeIds: list(p.paymentModeIds),
    text: text || undefined,
    minRupees: min && INT.test(min) ? Number(min) : undefined,
    maxRupees: max && INT.test(max) ? Number(max) : undefined,
  };
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) as EntryFilter;
}

/** EntryFilter → URL params (arrays comma-separated), empty fields omitted. */
export function filterToParams(f: EntryFilter): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(f)) {
    const s = Array.isArray(v) ? v.join(',') : v == null ? '' : String(v);
    if (s) out[k] = s;
  }
  return out;
}
