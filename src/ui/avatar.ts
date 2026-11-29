/** Category avatar: tinted circle behind the icon. Dark: 16% tint, icon 55% toward white. Light: 12% tint, full-colour icon. */
export function avatarColors(hex: string, dark: boolean): { bg: string; fg: string } {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (c: number) => Math.round(c * 0.55 + 255 * 0.45);
  return dark
    ? { bg: `rgba(${r},${g},${b},0.16)`, fg: `rgb(${mix(r)},${mix(g)},${mix(b)})` }
    : { bg: `rgba(${r},${g},${b},0.12)`, fg: hex };
}

/** CSS color-mix(in srgb, a p, b): blend hex `a` into hex `b` by `p` (0..1). Opaque result. */
export function mixHex(a: string, b: string, p: number): string {
  const rgb = (h: string) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((c, i) => Math.round(c * p + y[i] * (1 - p)).toString(16).padStart(2, '0')).join('')}`;
}
