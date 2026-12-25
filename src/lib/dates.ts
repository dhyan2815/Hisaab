/**
 * India has one offset, +05:30, all year, so IST is plain arithmetic. date-fns-tz got the same answer through Intl,
 * about 75 times slower, and every list row formats a time.
 */
const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** `d` moved so that its UTC fields read as the IST wall clock. */
const wall = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS);

export const toISTDate = (d: Date) => wall(d).toISOString().slice(0, 10);
export const toISTMonth = (d: Date) => toISTDate(d).slice(0, 7);
/** "28 Nov 2026" */
export function formatISTDate(d: Date): string {
  const w = wall(d);
  return `${w.getUTCDate()} ${MONTHS[w.getUTCMonth()]} ${w.getUTCFullYear()}`;
}
/** "1:40 PM" */
export function formatISTTime(d: Date): string {
  const w = wall(d);
  return `${w.getUTCHours() % 12 || 12}:${pad(w.getUTCMinutes())} ${w.getUTCHours() < 12 ? 'AM' : 'PM'}`;
}

/** IST wall-clock date + "HH:mm" → absolute instant. */
export const istDateTime = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+05:30`);

/** A real YYYY-MM, for months that come from outside (a link, a notification). */
export const isMonth = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function istMonthRange(month: string): { startDate: string; endDate: string } {
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { startDate: `${month}-01`, endDate: `${month}-${pad(lastDay)}` };
}

export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
}


/** Milliseconds until the next 00:00 IST (a full day when called exactly at midnight). */
export const msUntilNextISTMidnight = (now: Date): number => DAY_MS - (wall(now).getTime() % DAY_MS);

/** "HH:mm" of `d` on the IST wall clock. */
export const toISTHourMinute = (d: Date) => wall(d).toISOString().slice(11, 16);

/** Empty cells before the 1st in a Monday-first month grid. Calendar math only, no device TZ. */
export function mondayOffset(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
}

/**
 * Month-grid cells in rows of 7, the last row padded with null. Never lay the grid out with
 * flexWrap and `100 / 7` % widths: on Android the seven can add up to a hair over the row and
 * push Sunday down.
 */
export function weekRows<T>(cells: T[]): (T | null)[][] {
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => cells[w * 7 + d] ?? null));
}

export function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
}


/** IST calendar day `n` days after `ymd` (negative = before). Pure date math, no device TZ. */
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export type WeekdayKey = (typeof WEEKDAYS)[number];
/** Weekday of an IST calendar day, as the i18n key (`calendar.weekday.<key>`). */
export const weekdayKey = (ymd: string): WeekdayKey => {
  const [y, m, d] = ymd.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};
