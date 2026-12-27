import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import gu from './gu.json';
import { toISTDate, weekdayKey } from '../lib/dates';

export const LANGUAGES = ['en', 'gu'] as const;
export type Language = (typeof LANGUAGES)[number];

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, gu: { translation: gu } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Preset rows are translated by key; user-created names are shown as typed. */
export const presetName = (kind: 'category' | 'paymentMode', row: { presetKey: string | null; name: string }) =>
  row.presetKey ? i18n.t(`${kind}.${row.presetKey}`, { defaultValue: row.name }) : row.name;

export default i18n;

const monthNum = (month: string) => Number(month.slice(5));
/** "2026-11" → "November 2026" / "નવેમ્બર 2026" in the current language. */
export const monthLabel = (month: string, t: (key: string) => string = (k) => i18n.t(k)) => `${t(`months.${monthNum(month)}`)} ${month.slice(0, 4)}`;
/** "2026-09" → "Sep" / "સપ્ટે" (chart axis). */
export const monthShort = (month: string, t: (key: string) => string = (k) => i18n.t(k)) => t(`monthsShort.${monthNum(month)}`);

/** The months a range touches: "December 2026", "Oct – Dec 2026", "Nov 2026 – Jan 2027". */
export function periodLabel(from: string, to: string, t: (key: string) => string = (k) => i18n.t(k)): string {
  const [a, b] = [from.slice(0, 7), to.slice(0, 7)];
  if (a === b) return monthLabel(a, t);
  const [ya, yb] = [a.slice(0, 4), b.slice(0, 4)];
  return `${monthShort(a, t)}${ya === yb ? '' : ` ${ya}`} – ${monthShort(b, t)} ${yb}`;
}

type T = (key: string) => string;
const tt: T = (k) => i18n.t(k);
/** "2026-11-29" → "Sun 29 Nov" (day headers). */
export const dayShort = (ymd: string, t: T = tt) =>
  `${t(`calendar.weekday.${weekdayKey(ymd)}`)} ${Number(ymd.slice(8))} ${monthShort(ymd.slice(0, 7), t)}`;
/** "2026-11-29" → "Sunday, 29 Nov 2026" (Home subtitle, Day detail). */
export const dayLong = (ymd: string, t: T = tt) =>
  `${t(`weekdays.${weekdayKey(ymd)}`)}, ${Number(ymd.slice(8))} ${monthShort(ymd.slice(0, 7), t)} ${ymd.slice(0, 4)}`;
/** An instant → "28 Nov 2026" / "28 નવે 2026" in IST, for screens. Exports and file names keep `formatISTDate`. */
export const dateLabel = (d: Date, t: T = tt) => `${dayMonth(toISTDate(d), t)} ${toISTDate(d).slice(0, 4)}`;
/** "2026-11-01" → "1 Nov". */
export const dayMonth = (ymd: string, t: T = tt) => `${Number(ymd.slice(8))} ${monthShort(ymd.slice(0, 7), t)}`;
