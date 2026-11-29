/** Category avatar: tinted circle behind the icon. Dark: 16% tint, icon 55% toward white. Light: 12% tint, full-colour icon. */
export function avatarColors(hex: string, dark: boolean): { bg: string; fg: string } {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (c: number) => Math.round(c * 0.55 + 255 * 0.45);
  return dark
    ? { bg: `rgba(${r},${g},${b},0.16)`, fg: `rgb(${mix(r)},${mix(g)},${mix(b)})` }
    : { bg: `rgba(${r},${g},${b},0.12)`, fg: hex };
}
