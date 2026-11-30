import { addDays, istDateTime, mondayOffset, istMonthRange, toISTDate, toISTHourMinute, weekdayKey, type WeekdayKey } from '../lib/dates';

/**
 * Pure When-picker maths, all on the IST wall clock (Review focus 1). `now` is always passed in.
 * A `max` of undefined means no limit (time-only mode: a time of day can't be "in the future").
 */

/** The future limit: now, or a stored value that is already later (old future-dated rows stay re-savable). */
export const latestAllowed = (now: Date, initial?: Date): Date =>
  initial && initial.getTime() > now.getTime() ? initial : now;

const isAfter = (d: Date, max?: Date) => !!max && d.getTime() > max.getTime();

/** Offset chips (Now, −15 min…) always count back from now. */
export const offsetFromNow = (now: Date, minutes: number): Date => new Date(now.getTime() - minutes * 60_000);

/** Meal chips: the picked IST day at a fixed 'HH:mm'. */
export const atTimeOnDay = (picked: Date, hhmm: string): Date => istDateTime(toISTDate(picked), hhmm);

/** New IST day, same time; a time that would land past `max` is pulled back to `max`. */
export function withDay(picked: Date, ymd: string, max?: Date): Date {
  const d = istDateTime(ymd, toISTHourMinute(picked));
  return max && isAfter(d, max) ? max : d;
}

/** New time on the picked IST day, from a 12 h clock. `future` = past the limit (Set must be disabled). */
export function withTime(picked: Date, h12: number, min: number, pm: boolean, max?: Date): { value: Date; future: boolean } {
  const h = (h12 % 12) + (pm ? 12 : 0);
  const value = istDateTime(toISTDate(picked), `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  return { value, future: isAfter(value, max) };
}

export const isFuture = isAfter;

/** One drag notch on the clock: hour wraps 12↔1, minute wraps 59↔00, no carry, AM/PM untouched. */
export function stepClock(field: 'h' | 'm', h12: number, min: number, delta: number): { h12: number; min: number } {
  return field === 'h'
    ? { h12: (((h12 - 1 + delta) % 12) + 12) % 12 + 1, min }
    : { h12, min: (((min + delta) % 60) + 60) % 60 };
}

export type DayChip = { ymd: string; kind: 'today' | 'yesterday' | WeekdayKey };

/** Today, Yesterday, then the 5 earlier weekdays. */
export const dayChips = (today: string): DayChip[] =>
  Array.from({ length: 7 }, (_, i) => {
    const ymd = addDays(today, -i);
    return { ymd, kind: i === 0 ? 'today' : i === 1 ? 'yesterday' : weekdayKey(ymd) };
  });

export type MonthCell = { ymd: string | null; isToday: boolean; disabled: boolean };

/** Monday-first grid for 'yyyy-MM'; null cells pad the first week. Days after `maxYmd` are disabled. */
export function monthCells(month: string, today: string, maxYmd?: string): MonthCell[] {
  const pad: MonthCell[] = Array.from({ length: mondayOffset(month) }, () => ({ ymd: null, isToday: false, disabled: true }));
  const last = Number(istMonthRange(month).endDate.slice(8));
  const days = Array.from({ length: last }, (_, i) => {
    const ymd = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { ymd, isToday: ymd === today, disabled: !!maxYmd && ymd > maxYmd };
  });
  return [...pad, ...days];
}

export type Ago = { key: 'now' | 'minutes' | 'hours' | 'days'; count: number };

/** "now" / "N min ago" / "N h ago" / "N days ago". A future value reads as "now". */
export function agoLabel(now: Date, value: Date): Ago {
  const min = Math.floor((now.getTime() - value.getTime()) / 60_000);
  if (min < 1) return { key: 'now', count: 0 };
  if (min < 60) return { key: 'minutes', count: min };
  if (min < 1440) return { key: 'hours', count: Math.floor(min / 60) };
  return { key: 'days', count: Math.floor(min / 1440) };
}
