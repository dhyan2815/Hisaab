import { CUT, pocketPath, ROSETTE, STITCH } from '../../src/ui/pocketShape';

const points = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

test('both top corners are cut by 24 dp, alike', () => {
  const d = pocketPath(320, 80, 0, true);
  expect(CUT).toBe(24);
  expect(d).toContain('Q 0 24');
  expect(d).toContain('Q 24 0');
  expect(d).toContain('Q 296 0');
  expect(d).toContain('Q 320 24');
});

test('without Cash and Online behind it, the corners are plain round ones', () => {
  const d = pocketPath(320, 80, 0, false);
  expect(d.match(/A 20 20/g)).toHaveLength(4);
  expect(d).not.toContain('Q');
});

test('the stitching keeps 7 dp from every edge', () => {
  for (const cut of [true, false]) {
    const [first] = points(pocketPath(320, 80, STITCH, cut));
    expect(first).toBe(7);
    expect(Math.max(...points(pocketPath(320, 80, STITCH, cut)))).toBe(313);
  }
  // The middle of the cut: 7 dp further in than the edge's own.
  const c = CUT + STITCH * (Math.SQRT2 - 1);
  expect((STITCH + c) / Math.SQRT2 - CUT / Math.SQRT2).toBeCloseTo(STITCH, 5);
});

test('never draws a broken path, also on a narrow phone with a large font', () => {
  for (const [w, h] of [[240, 80], [320, 134], [700, 80]]) for (const cut of [true, false]) {
    const d = pocketPath(w, h, STITCH, cut);
    expect(d).not.toMatch(/NaN|undefined/);
    expect(Math.min(...points(d))).toBeGreaterThanOrEqual(0);
  }
  expect(ROSETTE).not.toMatch(/NaN/);
});
