import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const IST = 'Asia/Kolkata';

const pad = (n: number) => String(n).padStart(2, '0');

export const toISTDate = (d: Date) => formatInTimeZone(d, IST, 'yyyy-MM-dd');
export const toISTMonth = (d: Date) => formatInTimeZone(d, IST, 'yyyy-MM');
export const formatISTDate = (d: Date) => formatInTimeZone(d, IST, 'd MMM yyyy');
export const formatISTTime = (d: Date) => formatInTimeZone(d, IST, 'h:mm a');

/** IST wall-clock date + "HH:mm" → absolute instant. */
export const istDateTime = (date: string, hhmm: string) => fromZonedTime(`${date}T${hhmm}:00`, IST);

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
export function msUntilNextISTMidnight(now: Date): number {
  const next = fromZonedTime(`${toISTDate(new Date(now.getTime() + 86_400_000))}T00:00:00`, IST);
  const ms = next.getTime() - now.getTime();
  return ms > 86_400_000 ? ms - 86_400_000 : ms;
}

/** "HH:mm" of `d` on the IST wall clock. */
export const toISTHourMinute = (d: Date) => formatInTimeZone(d, IST, 'HH:mm');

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
