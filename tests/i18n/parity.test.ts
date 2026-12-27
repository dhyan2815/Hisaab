import en from '../../src/i18n/en.json';
import gu from '../../src/i18n/gu.json';

/** Same in both languages: brand-like words, and the confirm word (typed on any keyboard). */
const ALLOW_SAME = new Set(['paymentMode.upi', 'account.confirmWord', 'export.madeBy', 'move.label', 'when.am', 'when.pm']);

type Tree = { [k: string]: string | Tree };
const flat = (o: Tree, p = ''): [string, string][] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v, `${p}${k}.`)));
const vars = (s: string) => (s.match(/{{\s*\w+\s*}}/g) ?? []).map((v) => v.replace(/\s/g, '')).sort();

const enMap = new Map(flat(en as Tree));
const guMap = new Map(flat(gu as Tree));

test.each([...enMap])('%s is translated with matching placeholders', (key, enVal) => {
  const guVal = guMap.get(key);
  expect(guVal).toBeTruthy();
  expect(vars(guVal!)).toEqual(vars(enVal));
  if (!ALLOW_SAME.has(key)) expect(guVal).not.toBe(enVal);
});

test('gu has no keys en lacks', () => {
  expect([...guMap.keys()].filter((k) => !enMap.has(k))).toEqual([]);
});
