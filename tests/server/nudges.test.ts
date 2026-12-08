import { readFileSync } from 'fs';
import { join } from 'path';

const catalog = () => JSON.parse(readFileSync(join(__dirname, '../../server/nudges.json'), 'utf8'));

const ALLOWED: Record<string, string[]> = {
  noLog: [], general: [], overspend: ['amount'], lowBalance: ['amount'], milestone: ['amount', 'days'],
};
const holders = (line: string) => [...line.matchAll(/\{\{(\w*)\}\}/g)].map((m) => m[1]);
const plain = (lines: string[]) => lines.filter((l) => !holders(l).length).length;
const using = (lines: string[], name: string) => lines.filter((l) => holders(l).includes(name)).length;

test('version 1', () => expect(catalog().version).toBe(1));

describe.each(['en', 'gu'])('%s', (lng) => {
  test.each(Object.keys(ALLOWED))('%s: 30 unique short lines with allowed placeholders', (cat) => {
    const lines: string[] = catalog()[lng][cat];
    expect(lines).toHaveLength(30);
    expect(new Set(lines).size).toBe(30);
    for (const l of lines) {
      expect(l.trim()).toBe(l);
      expect(l.length).toBeGreaterThan(0);
      expect(l.length).toBeLessThanOrEqual(120);
      expect(holders(l).length).toBeLessThanOrEqual(1);
      for (const h of holders(l)) expect(ALLOWED[cat]).toContain(h);
      expect(l.replace(/\{\{\w+\}\}/g, '')).not.toMatch(/[{}]/);
    }
  });

  test('enough lines for every data situation', () => {
    const c = catalog()[lng];
    expect(plain(c.overspend)).toBeGreaterThanOrEqual(10);
    expect(plain(c.lowBalance)).toBeGreaterThanOrEqual(10);
    expect([plain(c.milestone), using(c.milestone, 'days'), using(c.milestone, 'amount')]).toEqual([10, 10, 10]);
  });
});
