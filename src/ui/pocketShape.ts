import { RADIUS } from '../theme/tokens';

/** How far the pocket's top corners are cut, and how far inside the edge its stitching runs, in dp. */
export const CUT = 24;
export const STITCH = 7;
/** Softens the points of the cut, so they look like cut leather rather than paper. */
const SOFT = 4;

const n = (v: number) => Math.round(v * 10) / 10;
const path = (...parts: (string | number)[]) => parts.map((p) => (typeof p === 'number' ? n(p) : p)).join(' ');

/**
 * Outline of the Balance pocket (#102), `inset` dp inside its edge: straight sides, round bottom corners, and top corners
 * cut at 45° when `cut`, else round too.
 */
export function pocketPath(w: number, h: number, inset: number, cut: boolean): string {
  const r = RADIUS.card - inset;
  const [left, top, right, bottom] = [inset, inset, w - inset, h - inset];
  const base = path('V', bottom - r, 'A', r, r, 0, 0, 1, right - r, bottom, 'H', left + r, 'A', r, r, 0, 0, 1, left, bottom - r, 'Z');
  if (!cut) return `${path('M', left, top + r, 'A', r, r, 0, 0, 1, left + r, top, 'H', right - r, 'A', r, r, 0, 0, 1, right, top + r)} ${base}`;
  // The cut keeps the same distance to the edge all along, so its ends move by less than `inset` does.
  const c = CUT + inset * (Math.SQRT2 - 1);
  const s = SOFT * Math.SQRT1_2;
  return `${path(
    'M', left, c + SOFT, 'Q', left, c, left + s, c - s, 'L', c - s, top + s, 'Q', c, top, c + SOFT, top,
    'H', w - c - SOFT, 'Q', w - c, top, w - c + s, top + s, 'L', right - s, c - s, 'Q', right, c, right, c + SOFT,
  )} ${base}`;
}

/** Two rosettes of fine crossing curves, like the engraving on a banknote, around (0, 0). */
function rosette(): string {
  const rings = [{ radius: 92, wave: 0.3, lobes: 14, curves: 9 }, { radius: 47, wave: 0.34, lobes: 10, curves: 6 }];
  return rings.flatMap(({ radius, wave, lobes, curves }) => Array.from({ length: curves }, (_, k) => {
    const steps = lobes * 10;
    const at = (i: number) => {
      const a = (i / steps) * 2 * Math.PI;
      const r = radius * (1 + wave * Math.sin(lobes * a + (k * 2 * Math.PI) / curves));
      return `${n(r * Math.cos(a))},${n(r * Math.sin(a))}`;
    };
    return `M${Array.from({ length: steps }, (_, i) => at(i)).join('L')}Z`;
  })).join('');
}
/** Drawn once: it is the same on every size of pocket. */
export const ROSETTE = rosette();
