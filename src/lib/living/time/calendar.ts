/**
 * Calendar arithmetic for the time board (`board: 'time'`), in whole numbers only.
 *
 * The Gregorian rules: a year is a leap year when it divides by 4, except a year ending in 00,
 * which must divide by 400. February has 29 days in a leap year, else 28. Weekdays are numbered
 * 0 = Sunday to 6 = Saturday.
 *
 * Two independent ways to find a weekday live here: `weekdayOf` counts days from 1 January of
 * year 1 (a Monday in the Gregorian calendar carried back), and `zellerWeekday` uses Zeller's
 * congruence. The truth rules (./checks.ts) use the second to check scenes built with the first,
 * and the unit tests check both against the JavaScript Date in UTC.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const ORDINARY_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** A date. `year` is null when the question never says it (then February must not matter). */
export interface CalDate {
  year: number | null;
  /** 1 to 12. */
  month: number;
  day: number;
}

export function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Days in a month. February with no year is unknown (null): a scene never guesses it. */
export function monthLength(year: number | null, month: number): number | null {
  if (month < 1 || month > 12) return null;
  if (month !== 2) return ORDINARY_LENGTHS[month - 1];
  if (year === null) return null;
  return isLeap(year) ? 29 : 28;
}

export function daysInYear(year: number): number {
  return isLeap(year) ? 366 : 365;
}

/** True when the date exists (29 February only in a leap year; no year means February 29 is refused). */
export function validDate(d: CalDate): boolean {
  if (!Number.isInteger(d.month) || !Number.isInteger(d.day) || d.day < 1) return false;
  if (d.year !== null && (!Number.isInteger(d.year) || d.year < 1)) return false;
  const len = monthLength(d.year, d.month);
  if (len === null) return d.month === 2 && d.day <= 28;
  return d.day <= len;
}

/** Leap years from year 1 up to and including `y`. */
function leapsUpTo(y: number): number {
  return Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
}

/** The day's number counting 1 January of year 1 as day 1 (Gregorian rules carried back). */
export function dayNumber(year: number, month: number, day: number): number {
  let n = 365 * (year - 1) + leapsUpTo(year - 1);
  for (let m = 1; m < month; m++) n += monthLength(year, m) as number;
  return n + day;
}

/** The weekday (0 = Sunday), by counting days: day 1 (1 January of year 1) was a Monday. */
export function weekdayOf(year: number, month: number, day: number): number {
  return dayNumber(year, month, day) % 7;
}

/** The weekday (0 = Sunday) by Zeller's congruence: an independent check on `weekdayOf`. */
export function zellerWeekday(year: number, month: number, day: number): number {
  let m = month;
  let y = year;
  if (m < 3) { m += 12; y -= 1; }
  const k = y % 100;
  const j = Math.floor(y / 100);
  const h = (day + Math.floor((13 * (m + 1)) / 5) + k + Math.floor(k / 4) + Math.floor(j / 4) + 5 * j) % 7;
  // Zeller counts 0 = Saturday.
  return (h + 6) % 7;
}

/** Days from `a` to `b` (positive when b is later), both with the same known year or both with years. */
export function daysBetween(a: CalDate, b: CalDate): number | null {
  if (a.year !== null && b.year !== null) return dayNumber(b.year, b.month, b.day) - dayNumber(a.year, a.month, a.day);
  if (a.year !== null || b.year !== null) return null;
  // No year: only inside one year, never across the end of February.
  if (crossesFebruaryEnd(a, b)) return null;
  const Y = 2001; // an ordinary year; the span does not touch 29 February, so any year gives the same count
  return dayNumber(Y, b.month, b.day) - dayNumber(Y, a.month, a.day);
}

/** True when going from a to b (either way, same year) passes the end of February. */
export function crossesFebruaryEnd(a: CalDate, b: CalDate): boolean {
  const lo = a.month * 100 + a.day <= b.month * 100 + b.day ? a : b;
  const hi = lo === a ? b : a;
  const loKey = lo.month * 100 + lo.day;
  const hiKey = hi.month * 100 + hi.day;
  return loKey <= 228 && hiKey >= 301;
}

/** `n` days after the date (n ≥ 0), month by month. Null when a February with no year is crossed. */
export function addDays(d: CalDate, n: number): CalDate | null {
  if (!Number.isInteger(n) || n < 0) return null;
  let { year, month, day } = d;
  let left = n;
  for (;;) {
    const len = monthLength(year, month);
    if (len === null) return null;
    if (day + left <= len) return { year, month, day: day + left };
    left -= len - day + 1;
    day = 1;
    month += 1;
    if (month === 13) {
      month = 1;
      if (year === null) return null;
      year += 1;
    }
  }
}

/** The weekday a given number of days after (or before, n < 0) a weekday. */
export function shiftWeekday(w: number, n: number): number {
  return ((w + n) % 7 + 7) % 7;
}

/**
 * True when 29 February falls after `d` and on or before the same date a year later: the year
 * step is then 366 days, so the weekday moves on 2; else 1.
 */
export function leapDayInYearAfter(d: CalDate): boolean {
  if (d.year === null) return false;
  if (d.month <= 2) return isLeap(d.year); // this year's 29 February is still to come
  return isLeap(d.year + 1);
}

/** The weekday of a date worked out from an anchor date whose weekday is known. Null when unsafe. */
export function weekdayFromAnchor(anchor: CalDate, anchorWeekday: number, d: CalDate): number | null {
  const n = daysBetween(anchor, d);
  return n === null ? null : shiftWeekday(anchorWeekday, n);
}

/** "1st", "2nd", "3rd", "4th", "11th", "22nd". */
export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  const u = n % 10;
  return `${n}${u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'}`;
}

/** "18 June 2024" or "18 June". */
export function dateText(d: CalDate): string {
  return `${d.day} ${MONTHS[d.month - 1]}${d.year !== null ? ` ${d.year}` : ''}`;
}

/** "the 18th of June 2024" for the voice. */
export function dateSaid(d: CalDate): string {
  return `the ${ordinal(d.day)} of ${MONTHS[d.month - 1]}${d.year !== null ? ` ${d.year}` : ''}`;
}

/** Month name from a full name or a three-letter short name ("Jan", "Sept" too), or null. */
export function monthFromWord(w: string): number | null {
  const s = w.toLowerCase().replace(/\.$/, '');
  for (let i = 0; i < 12; i++) {
    const full = MONTHS[i].toLowerCase();
    if (s === full || s === full.slice(0, 3) || (i === 8 && s === 'sept')) return i + 1;
  }
  return null;
}

export function weekdayFromWord(w: string): number | null {
  const i = WEEKDAYS.findIndex((x) => x.toLowerCase() === w.toLowerCase());
  return i === -1 ? null : i;
}
