/**
 * Clock arithmetic for the time board (`board: 'time'`), in whole minutes.
 *
 * A time of day is minutes after midnight, 0 to 1439. On the board a clock carries a running
 * count of minutes from the start of the scene (it may pass 1440), so its hands can sweep forward
 * through midnight; what it shows is that count modulo 1440.
 *
 * Reading is strict: "9:30 pm", "9:30 p.m.", "21:30" and "09:45" are times; "9:45" with no a.m.
 * or p.m. is not (it could be morning or evening), and neither is "quarter to 7". 24-hour times
 * need two digits for the hour.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

export type ClockFormat = '12' | '24';

export interface ClockTime {
  /** Minutes after midnight, 0 to 1439. */
  minutes: number;
  format: ClockFormat;
}

export const DAY = 1440;

export function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

/** A time as the question writes it, or null when it is not exactly a clock time. */
export function parseTime(raw: string): ClockTime | null {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (/^(12 )?noon$/i.test(s)) return { minutes: 720, format: '12' };
  if (/^(12 )?midnight$/i.test(s)) return { minutes: 0, format: '12' };
  const twelve = /^(\d{1,2}):(\d{2}) ?(am|pm|a\.m\.?|p\.m\.?)$/i.exec(s);
  if (twelve) {
    const h = Number(twelve[1]);
    const m = Number(twelve[2]);
    if (h < 1 || h > 12 || m > 59) return null;
    const pm = /^p/i.test(twelve[3]);
    return { minutes: (h % 12 + (pm ? 12 : 0)) * 60 + m, format: '12' };
  }
  const full = /^(\d{2}):(\d{2})$/.exec(s);
  if (full) {
    const h = Number(full[1]);
    const m = Number(full[2]);
    if (h > 23 || m > 59) return null;
    return { minutes: h * 60 + m, format: '24' };
  }
  return null;
}

/** The pattern a time is read from (a.m./p.m. or two-digit 24-hour), for the shape readers. */
export const TIME_RE = "(\\d{1,2}:\\d{2}(?: ?(?:am|pm|a\\.m\\.?|p\\.m\\.?))?|(?:12 )?noon|(?:12 )?midnight)";

const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);

/** "9:30 pm", "12:00 pm" (noon), "12:00 am" (midnight). */
export function format12(minutes: number): string {
  const m = mod(minutes, DAY);
  const h = Math.floor(m / 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${two(m % 60)} ${h < 12 ? 'am' : 'pm'}`;
}

/** "21:30", "09:45", "00:10". */
export function format24(minutes: number): string {
  const m = mod(minutes, DAY);
  return `${two(Math.floor(m / 60))}:${two(m % 60)}`;
}

export function formatTime(minutes: number, format: ClockFormat): string {
  return format === '12' ? format12(minutes) : format24(minutes);
}

/** The time as the voice says it: "9:30 p.m.", "12 noon", "midnight", "21:30". */
export function timeSaid(minutes: number, format: ClockFormat): string {
  const m = mod(minutes, DAY);
  if (format === '24') return format24(m);
  if (m === 720) return '12 noon';
  if (m === 0) return 'midnight';
  return format12(m).replace(/ am$/, ' a.m.').replace(/ pm$/, ' p.m.');
}

/** "6 hours 45 minutes", "1 hour", "40 minutes", "0 minutes". */
export function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hs = `${h} hour${h === 1 ? '' : 's'}`;
  const ms = `${m} minute${m === 1 ? '' : 's'}`;
  if (h === 0) return ms;
  if (m === 0) return hs;
  return `${hs} ${ms}`;
}

/** A short hop label: "+ 3 h", "+ 15 min", "+ 2 h 30 min". */
export function hopLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `+ ${m} min`;
  if (m === 0) return `+ ${h} h`;
  return `+ ${h} h ${m} min`;
}

/** Minutes in a hop label ("+ 2 h 30 min" → 150), or null. The truth rules read labels back with this. */
export function hopMinutes(label: string): number | null {
  const m = /^\+ (?:(\d+) h)?(?: ?(\d+) min)?$/.exec(label.trim());
  if (!m || (m[1] === undefined && m[2] === undefined)) return null;
  return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
}

/** True when the time is after noon (12:00 pm to 11:59 pm). */
export function isAfternoon(minutes: number): boolean {
  return mod(minutes, DAY) >= 720;
}

/**
 * A duration as the question writes it: "6 hours 45 minutes", "5 hours", "40 minutes",
 * "2 days 9 hours", "14 minutes 53 seconds", "135 minutes". Units must be next to each other,
 * biggest first. Returns the amount in the smaller unit, with both units named.
 */
export type TimeUnit = 'day' | 'hour' | 'minute' | 'second';

export const UNIT_NEXT: Record<TimeUnit, { smaller: TimeUnit; factor: number } | null> = {
  day: { smaller: 'hour', factor: 24 },
  hour: { smaller: 'minute', factor: 60 },
  minute: { smaller: 'second', factor: 60 },
  second: null,
};

export function unitFromWord(w: string): TimeUnit | null {
  const s = w.toLowerCase();
  if (/^days?$/.test(s)) return 'day';
  if (/^(hours?|h|hrs?)$/.test(s)) return 'hour';
  if (/^(minutes?|min|mins)$/.test(s)) return 'minute';
  if (/^(seconds?|s|secs?)$/.test(s)) return 'second';
  return null;
}

export interface Amount {
  /** The bigger unit and how many of it (0 when the amount names only one unit). */
  big: TimeUnit;
  bigCount: number;
  /** The smaller unit and how many of it. */
  small: TimeUnit;
  smallCount: number;
  /** True when the text named only one unit (then `big` is that unit and smallCount is 0). */
  single: boolean;
}

export const DURATION_RE = '(\\d+) (days?|hours?|minutes?|seconds?)(?: (\\d+) (hours?|minutes?|seconds?))?';

export function parseAmount(a: string, ua: string, b?: string, ub?: string): Amount | null {
  const u1 = unitFromWord(ua);
  if (!u1) return null;
  const n1 = Number(a);
  if (b === undefined || ub === undefined) {
    const next = UNIT_NEXT[u1];
    return { big: u1, bigCount: n1, small: next ? next.smaller : u1, smallCount: 0, single: true };
  }
  const u2 = unitFromWord(ub);
  const next = UNIT_NEXT[u1];
  if (!u2 || !next || next.smaller !== u2) return null;
  const n2 = Number(b);
  if (n2 >= next.factor) return null;
  return { big: u1, bigCount: n1, small: u2, smallCount: n2, single: false };
}

/** Minutes in an hours-and-minutes (or minutes) amount, or null for other units. */
export function amountMinutes(x: Amount): number | null {
  if (x.big === 'hour') return x.bigCount * 60 + (x.single ? 0 : x.smallCount);
  if (x.big === 'minute' && x.single) return x.bigCount;
  return null;
}

const UNIT_NAME: Record<TimeUnit, [string, string]> = {
  day: ['day', 'days'],
  hour: ['hour', 'hours'],
  minute: ['minute', 'minutes'],
  second: ['second', 'seconds'],
};

export function unitName(u: TimeUnit, n: number): string {
  return UNIT_NAME[u][n === 1 ? 0 : 1];
}
