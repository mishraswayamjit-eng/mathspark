/**
 * The time board's lesson adapter: reads a question's "Explain it to me" lesson (written and
 * checked offline, src/data/teach/scripts.json), finds the problem in the lesson's opening lines
 * in one of a closed list of exact shapes, builds the clock or calendar scene and puts it in
 * place of the lesson's working (src/lib/living/lessonParts.ts).
 *
 * The lesson's first beat (the question, as the lesson writes it) stays as the intro. The scene
 * starts at the second beat and ends on the keyed answer, so nothing of the lesson plays after it.
 *
 * Shapes (the lesson's opening label lines, exactly; design/living-maths/boards/time.md):
 *   arrival        "Leaves 8:55 am. Takes 5 hours 40 minutes. Arrives ?"
 *   duration       "6:45 am to 2:40 pm = ?", "Movie: 2:40 pm to 5:10 pm. How long?"
 *   twentyFour     "6:25 pm = ?" (the question names the 24-hour clock), "17:20 on the 24-hour clock = ?"
 *   fastSlow       "Right at 6:00 am. Gains 3 min each hour. At 3:00 pm shows ?"
 *   together       "Together at 7:35 am. Every 20 and every 30 min. Next?"
 *   convert        "135 minutes = ? hours ? minutes", "3 hours 45 minutes = ? minutes"
 *   weekdayAfter   "18 June 2024: Tuesday. 15 July 2024: ?", "17th = Saturday. 1st = ?"
 *   sameDateLater  "16 February 2019: Saturday. 16 February 2021: ?"
 *   yearOnWeekday  "2nd October 2000 = Monday. Sunday in which year?"
 *   dateAfter      "24 May 2028 + 68 days = ?"
 *   daysBetween    "20 February 2024 → 5 March 2024: how many days?"
 *   weekdayCount   "31 days. 1st: Monday. Mondays = ?"
 *   fiveTimes      "9th April 1990 = Monday. Which days came 5 times?"
 *   daysFromToday  "Today = Wednesday. 10 days from today = ?"
 *
 * A Living lesson is returned only when the shape reads exactly, the scene is built, the keyed
 * answer reads as the same kind of answer and equals the scene's, the lesson's own answer line
 * agrees, the lesson does not answer in its first beat, and the scene passes every truth rule
 * (./checks.ts). Clock-hand angles are never this board's (owner decision: their own lesson).
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, numbersIn, type LivingLesson } from '../lessonParts';
import { tidy } from '../ratio/read';
import { MONTHS, WEEKDAYS, monthFromWord, weekdayFromWord, type CalDate } from './calendar';
import { DURATION_RE, TIME_RE, amountMinutes, parseAmount, parseTime, UNIT_NEXT, unitFromWord, type ClockFormat } from './clock';
import { buildArrival, buildConvert, buildDuration, buildFastSlow, buildTogether, buildTwentyFour } from './buildClock';
import {
  buildDateAfter, buildDaysBetween, buildDaysFromToday, buildFiveTimes, buildSameDateLater, buildWeekdayAfter,
  buildWeekdayCount, buildYearOnWeekday,
} from './buildCalendar';
import { timeProblems } from './checks';
import type { TimeAnswer, TimeScene, TimeSpec } from './types';

const MEASUREMENT = 'gr5_measurement';
const HCFLCM = 'gr5_hcflcm';

/** Chapters the time board serves (Grade 4 Time borrows gr5_measurement, Grade 4 Factors gr5_hcflcm). */
export const TIME_NODES: ReadonlySet<string> = new Set([MEASUREMENT, HCFLCM]);

interface Ctx {
  id: string;
  beats: TeachBeat[];
  /** Every label line the lesson writes in its first beat, tidied, joined by one space. */
  head: string;
  /** The first beat's words (the question as the lesson says it). */
  say0: string;
}

interface Found {
  shape: string;
  build: () => TimeScene | null;
}

const T = TIME_RE;
const D = DURATION_RE;
const WD = '(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)';
const DATE = '(\\d{1,2})(?:st|nd|rd|th)? ([A-Z][a-z]+)\\.?(?: (\\d{4}))?';
const SEP = ' ?(?:=|:) ?';

const rx = (s: string, flags = '') => new RegExp(`^${s}$`, flags);

/** A date from regex groups (day, month word, year), or null when it is not a real date. */
function dateOf(day: string, month: string, year: string | undefined): CalDate | null {
  const m = monthFromWord(month);
  if (!m) return null;
  const d = Number(day);
  if (d < 1 || d > 31) return null;
  return { year: year ? Number(year) : null, month: m, day: d };
}

function wd(w: string): number {
  return weekdayFromWord(w) as number;
}

// ── Clock readers ─────────────────────────────────────────────────────────────

function readClock(ctx: Ctx, keyFormat: ClockFormat | null): Found | null {
  const { head, say0, id } = ctx;
  let m: RegExpExecArray | null;

  m = rx(`(?:Leaves|Departs|Starts) ${T}\\. (?:Journey|Takes) ${D}\\. Arrives ?\\?`, 'i').exec(head);
  if (m) {
    const t = parseTime(m[1]);
    const amt = parseAmount(m[2], m[3], m[4], m[5]);
    const add = amt ? amountMinutes(amt) : null;
    if (!t || add === null || !keyFormat) return null;
    const spec: TimeSpec = { shape: 'arrival', start: t.minutes, startFormat: t.format, add, keyFormat };
    return { shape: 'arrival', build: () => buildArrival(id, spec) };
  }

  const dur = [
    rx(`(?:[A-Z][A-Za-z]*: )?${T} to ${T}\\. How long\\?`, 'i'),
    rx(`${T} to ${T} = \\?`, 'i'),
    rx(`Leaves ${T}\\. Reaches ${T}(?: next morning)?\\. How long\\?`, 'i'),
  ];
  for (const r of dur) {
    m = r.exec(head);
    if (!m) continue;
    const a = parseTime(m[1]);
    const b = parseTime(m[2]);
    if (!a || !b || a.format !== b.format) return null;
    if (b.minutes <= a.minutes) {
      // Through midnight: from p.m. to a.m. on the 12-hour clock, or said in words on the 24-hour clock.
      const pmToAm = a.format === '12' && a.minutes >= 720 && b.minutes < 720;
      if (a.format === '12' ? !pmToAm : !/next (morning|day)/i.test(say0 + ' ' + head)) return null;
    }
    const spec: TimeSpec = { shape: 'duration', start: a.minutes, end: b.minutes, format: a.format };
    return { shape: 'duration', build: () => buildDuration(id, spec) };
  }

  m = rx(`${T}(?: on the 24-hour clock)? = \\?(?: on the 12-hour clock| in 24-hour time| \\(24-hour clock\\))?`, 'i').exec(head);
  if (m && /\b(12|24)-hour\b/i.test(say0 + ' ' + head)) {
    const t = parseTime(m[1]);
    if (!t) return null;
    const spec: TimeSpec = { shape: 'twentyFour', time: t.minutes, from: t.format };
    return { shape: 'twentyFour', build: () => buildTwentyFour(id, spec) };
  }

  const fast = [
    { r: rx(`(?:Clock|Watch) (gains|loses) (\\d+) (minutes|seconds) every hour\\. Correct at ${T}\\. What does it show at ${T}\\?`, 'i'), g: [1, 2, 3, 4, 5] },
    { r: rx(`Right at ${T}\\. (Gains|Loses) (\\d+) min each hour\\. At ${T} shows \\?`, 'i'), g: [2, 3, 0, 1, 4] },
  ];
  for (const { r, g } of fast) {
    m = r.exec(head);
    if (!m) continue;
    const gains = /^gains$/i.test(m[g[0]]);
    const per = Number(m[g[1]]);
    const unit = g[2] === 0 ? 'minute' : unitFromWord(m[g[2]]);
    const set = parseTime(m[g[3]]);
    const at = parseTime(m[g[4]]);
    if (!set || !at || set.format !== '12' || at.format !== '12' || (unit !== 'minute' && unit !== 'second')) return null;
    const spec: TimeSpec = { shape: 'fastSlow', set: set.minutes, at: at.minutes, perHour: per, unit, gains };
    return { shape: 'fastSlow', build: () => buildFastSlow(id, spec) };
  }

  const together = /\btogether\b/i.test(say0) && /\b(next|again)\b/i.test(say0);
  m = rx(`Together at ${T}\\. Every (\\d+) and every (\\d+) min\\. Next\\?`, 'i').exec(head);
  if (m && together) {
    const t = parseTime(m[1]);
    const noun = /^Two ([a-z]+) /.exec(say0);
    if (!t || t.format !== '12') return null;
    const spec: TimeSpec = { shape: 'together', start: t.minutes, every: [Number(m[2]), Number(m[3])] };
    return { shape: 'together', build: () => buildTogether(id, spec, noun ? noun[1] : '') };
  }
  m = rx(`([A-Z][a-z]+) [a-z]+ every (\\d+)(?:, (\\d+))? and (\\d+) minutes from ${T}\\.`, 'i').exec(head);
  if (m && together) {
    const t = parseTime(m[5]);
    if (!t || t.format !== '12') return null;
    const every = [m[2], m[3], m[4]].filter((x) => x !== undefined).map(Number);
    if (new Set(every).size !== every.length) return null;
    const spec: TimeSpec = { shape: 'together', start: t.minutes, every };
    return { shape: 'together', build: () => buildTogether(id, spec, m![1].toLowerCase()) };
  }
  return null;
}

function readConvert(ctx: Ctx, key: string): Found | null {
  const { head, say0, id } = ctx;
  let m: RegExpExecArray | null;
  const toSmall = (n1: string, u1: string, n2: string | undefined, u2: string | undefined, target: string): Found | null => {
    const amt = parseAmount(n1, u1, n2, u2);
    const tu = unitFromWord(target);
    if (!amt || !tu) return null;
    const next = UNIT_NEXT[amt.big];
    if (!next || next.smaller !== tu) return null;
    const spec: TimeSpec = { shape: 'convert', big: amt.big, bigCount: amt.bigCount, small: tu, smallCount: amt.single ? 0 : amt.smallCount, toSmall: true, answerHms: false };
    return { shape: 'convert', build: () => buildConvert(id, spec) };
  };
  m = rx(`${D} = \\? (minutes|seconds|hours)`).exec(head);
  if (m) return toSmall(m[1], m[2], m[3], m[4], m[5]);
  m = rx(`How many (minutes|seconds|hours) are there in ${D}\\?`).exec(head);
  if (m) return toSmall(m[2], m[3], m[4], m[5], m[1]);
  if (/^How many (hours|minutes|seconds) is that\?$/.test(head)) {
    m = new RegExp(`(?:lasts|is) ${D}(?: long)?\\. How many (hours|minutes|seconds) is that[.?]$`).exec(say0);
    if (m) return toSmall(m[1], m[2], m[3], m[4], m[5]);
  }
  m = rx(`(\\d+) (minutes|seconds|hours) = \\? (hours|minutes|days) \\? (minutes|seconds|hours)`).exec(head);
  if (m) {
    const small = unitFromWord(m[2]);
    const big = unitFromWord(m[3]);
    const small2 = unitFromWord(m[4]);
    if (!small || !big || small2 !== small) return null;
    const next = UNIT_NEXT[big];
    if (!next || next.smaller !== small) return null;
    if (!/\d+ [a-z]+ \d+ [a-z]+|\d+ hours?$/.test(key) && !/^\d+ (hours?|minutes?)$/.test(key)) return null;
    const spec: TimeSpec = { shape: 'convert', big, bigCount: Number(m[1]), small, smallCount: 0, toSmall: false, answerHms: true };
    return { shape: 'convert', build: () => buildConvert(id, spec) };
  }
  return null;
}

// ── Calendar readers ──────────────────────────────────────────────────────────

const HOLIDAYS: Record<string, [number, number]> = {
  'Republic Day': [1, 26],
  'Independence Day': [8, 15],
  'Gandhi Jayanti': [10, 2],
  "Children's Day": [11, 14],
  "Teachers' Day": [9, 5],
  Christmas: [12, 25],
  "All Fools' Day": [4, 1],
  "April Fools' Day": [4, 1],
};
const HOLIDAY = `(${Object.keys(HOLIDAYS).join('|')})`;

/**
 * A fixed-date day's date, from the table. Any date the lesson itself writes for it
 * ("Republic Day = 26 January", "Teachers' Day: 5 September") must agree, or the lesson is refused.
 */
function holidayDate(ctx: Ctx, name: string): { month: number; day: number } | null {
  const known = HOLIDAYS[name];
  if (!known) return null;
  const said = new RegExp(`${name}\\s*(?:=|:)\\s*(\\d{1,2})(?:st|nd|rd|th)? ([A-Z][a-z]+)`);
  for (const b of ctx.beats) {
    for (const op of b.board ?? []) {
      if (op.op !== 'write') continue;
      const m = said.exec(tidy(op.text));
      if (m && (Number(m[1]) !== known[1] || monthFromWord(m[2]) !== known[0])) return null;
    }
  }
  return { month: known[0], day: known[1] };
}

/** Optional trailing statements of the days' dates ("All Fools' Day: 1 April. Teachers' Day: 5 September"). */
const STATED = "(?: [A-Z][A-Za-z' ]*: \\d{1,2}(?:st|nd|rd|th)? [A-Z][a-z]+\\.?)*";

function readCalendar(ctx: Ctx): Found | null {
  const { head, say0, id } = ctx;
  let m: RegExpExecArray | null;

  m = rx(`${DATE}${SEP}${WD}\\.? ${DATE}${SEP}\\?`).exec(head);
  if (m) {
    const a = dateOf(m[1], m[2], m[3]);
    const b0 = dateOf(m[5], m[6], m[7]);
    if (!a || !b0) return null;
    let b = b0;
    if (a.year !== null && b.year === null) {
      if (!/\b(that|the same) year\b/i.test(say0)) return null;
      b = { ...b, year: a.year };
    }
    if (a.year === null && b.year !== null) return null;
    const w = wd(m[4]);
    if (a.year !== null && b.year !== null && a.month === b.month && a.day === b.day && b.year > a.year) {
      const spec: TimeSpec = { shape: 'sameDateLater', anchor: a, anchorWeekday: w, year: b.year };
      return { shape: 'sameDateLater', build: () => buildSameDateLater(id, spec) };
    }
    const spec: TimeSpec = { shape: 'weekdayAfter', anchor: a, anchorWeekday: w, target: b };
    return { shape: 'weekdayAfter', build: () => buildWeekdayAfter(id, spec) };
  }

  m = rx(`(\\d{1,2})(?:st|nd|rd|th)${SEP}${WD}\\. (\\d{1,2})(?:st|nd|rd|th)${SEP}\\?`).exec(head);
  if (m && /\b(month|same month)\b/i.test(say0)) {
    const a: CalDate = { year: null, month: 0, day: Number(m[1]) };
    const b: CalDate = { year: null, month: 0, day: Number(m[3]) };
    if (a.day > 28 || b.day > 28 || a.day < 1 || b.day < 1) return null;
    const spec: TimeSpec = { shape: 'weekdayAfter', anchor: a, anchorWeekday: wd(m[2]), target: b };
    return { shape: 'weekdayAfter', build: () => buildWeekdayAfter(id, spec) };
  }

  m = rx(`Today${SEP}${WD}\\. (\\d+) days from today${SEP}\\?`).exec(head);
  if (m) {
    const spec: TimeSpec = { shape: 'daysFromToday', weekday: wd(m[1]), days: Number(m[2]) };
    return { shape: 'daysFromToday', build: () => buildDaysFromToday(id, spec) };
  }

  m = rx(`${DATE}${SEP}${WD}\\. Which days? came 5 times\\?`).exec(head);
  if (m) {
    const a = dateOf(m[1], m[2], m[3]);
    if (!a) return null;
    const spec: TimeSpec = { shape: 'fiveTimes', anchor: a, anchorWeekday: wd(m[4]) };
    return { shape: 'fiveTimes', build: () => buildFiveTimes(id, spec) };
  }

  m = rx(`${DATE}${SEP}${WD}\\. ${WD} in(?: which year)? ?\\?`).exec(head);
  if (m) {
    const a = dateOf(m[1], m[2], m[3]);
    if (!a || a.year === null) return null;
    const spec: TimeSpec = { shape: 'yearOnWeekday', anchor: a, anchorWeekday: wd(m[4]), want: wd(m[5]) };
    return { shape: 'yearOnWeekday', build: () => buildYearOnWeekday(id, spec) };
  }
  m = rx(`${HOLIDAY} (\\d{4})${SEP}${WD}\\. ${WD} in(?: which year)? ?\\?`).exec(head);
  if (m) {
    const hd = holidayDate(ctx, m[1]);
    if (!hd) return null;
    const a: CalDate = { year: Number(m[2]), ...hd };
    const spec: TimeSpec = { shape: 'yearOnWeekday', anchor: a, anchorWeekday: wd(m[3]), want: wd(m[4]) };
    return { shape: 'yearOnWeekday', build: () => buildYearOnWeekday(id, spec) };
  }
  m = rx(`${HOLIDAY} (\\d{4})${SEP}${WD}\\. ${HOLIDAY}${SEP}\\?${STATED}`).exec(head);
  if (m && m[1] !== m[4] && /\b(that|the same) year\b/i.test(say0)) {
    const a = holidayDate(ctx, m[1]);
    const b = holidayDate(ctx, m[4]);
    if (!a || !b) return null;
    const year = Number(m[2]);
    const spec: TimeSpec = { shape: 'weekdayAfter', anchor: { year, ...a }, anchorWeekday: wd(m[3]), target: { year, ...b } };
    return { shape: 'weekdayAfter', build: () => buildWeekdayAfter(id, spec) };
  }
  m = rx(`${HOLIDAY} (\\d{4})${SEP}${WD}\\. ${HOLIDAY} (\\d{4})${SEP}\\?`).exec(head);
  if (m) {
    if (m[1] !== m[4]) return null;
    const hd = holidayDate(ctx, m[1]);
    if (!hd) return null;
    const spec: TimeSpec = { shape: 'sameDateLater', anchor: { year: Number(m[2]), ...hd }, anchorWeekday: wd(m[3]), year: Number(m[5]) };
    return { shape: 'sameDateLater', build: () => buildSameDateLater(id, spec) };
  }

  m = rx(`Vacation (?:begins|began) ${DATE}, lasts (\\d+) days\\. Reopens\\?`).exec(head);
  if (m) {
    const s = dateOf(m[1], m[2], m[3]);
    if (!s) return null;
    const spec: TimeSpec = { shape: 'dateAfter', start: s, days: Number(m[4]) };
    return { shape: 'dateAfter', build: () => buildDateAfter(id, spec) };
  }
  m = rx(`${DATE} \\+ (\\d+) days${SEP}\\?`).exec(head);
  if (m) {
    const s = dateOf(m[1], m[2], m[3]);
    if (!s) return null;
    const spec: TimeSpec = { shape: 'dateAfter', start: s, days: Number(m[4]) };
    return { shape: 'dateAfter', build: () => buildDateAfter(id, spec) };
  }

  const between: Array<{ r: RegExp; countFirst: boolean; third?: boolean }> = [
    { r: rx(`${DATE} → ${DATE}: how many days\\?`), countFirst: false },
    { r: rx(`${DATE} to ${DATE}, counting both dates = \\? days`), countFirst: true },
    { r: rx(`${DATE} to ${DATE}, both days counted`), countFirst: true },
    { r: rx(`${DATE} to ${DATE}, not counting ${DATE}`), countFirst: false, third: true },
  ];
  for (const { r, countFirst, third } of between) {
    m = r.exec(head);
    if (!m) continue;
    const a = dateOf(m[1], m[2], m[3]);
    const b = dateOf(m[4], m[5], m[6]);
    if (!a || !b || (a.year === null) !== (b.year === null)) return null;
    if (third) {
      const c = dateOf(m[7], m[8], m[9]);
      if (!c || c.month !== a.month || c.day !== a.day || c.year !== a.year) return null;
    }
    const spec: TimeSpec = { shape: 'daysBetween', from: a, to: b, countFirst };
    return { shape: 'daysBetween', build: () => buildDaysBetween(id, spec) };
  }

  const counts = [
    rx(`Month of (\\d+) days\\. 1st${SEP}${WD}\\. How many ${WD}s\\?`),
    rx(`(\\d+) days\\. 1st${SEP}${WD}\\. ${WD}s${SEP}\\?`),
  ];
  for (const r of counts) {
    m = r.exec(head);
    if (!m) continue;
    const spec: TimeSpec = { shape: 'weekdayCount', length: Number(m[1]), first: wd(m[2]), want: wd(m[3]) };
    return { shape: 'weekdayCount', build: () => buildWeekdayCount(id, spec) };
  }
  return null;
}

// ── The keyed answer ──────────────────────────────────────────────────────────

/** The keyed answer read as the same kind of answer as the scene's, or null. */
export function keyAs(kind: TimeAnswer['kind'], raw: string): TimeAnswer | null {
  const key = tidy(raw);
  switch (kind) {
    case 'clock': {
      const t = parseTime(key);
      return t ? { kind: 'clock', minutes: t.minutes, format: t.format } : null;
    }
    case 'duration':
    case 'hms': {
      const m = /^(?:(\d+) hours?)?(?: ?(\d+) min(?:ute)?s?)?$/.exec(key);
      if (!m || (m[1] === undefined && m[2] === undefined)) return null;
      const h = Number(m[1] ?? 0);
      const mm = Number(m[2] ?? 0);
      if (mm >= 60) return null;
      return kind === 'duration' ? { kind: 'duration', minutes: h * 60 + mm } : { kind: 'hms', hours: h, minutes: mm };
    }
    case 'number': {
      const m = /^(\d+)(?: [a-z]+)?$/.exec(key);
      return m ? { kind: 'number', value: Number(m[1]) } : null;
    }
    case 'weekday': {
      const w = weekdayFromWord(key);
      return w === null ? null : { kind: 'weekday', day: w };
    }
    case 'weekdays': {
      const m = new RegExp(`^${WD}(?: (?:&|and) ${WD})?$`).exec(key);
      if (!m) return null;
      const days = [m[1], m[2]].filter((x) => x !== undefined).map(wd).sort((a, b) => a - b);
      return { kind: 'weekdays', days };
    }
    case 'date': {
      const m = /^(\d{1,2})(?:st|nd|rd|th)? ([A-Z][a-z]+)$/.exec(key);
      const month = m ? monthFromWord(m[2]) : null;
      return m && month ? { kind: 'date', month, day: Number(m[1]) } : null;
    }
    case 'year': {
      return /^\d{4}$/.test(key) ? { kind: 'year', year: Number(key) } : null;
    }
    default:
      return null;
  }
}

/** The clock the key is written on, for an arrival (its answer is written the key's way). */
function keyFormatOf(raw: string): ClockFormat | null {
  const t = parseTime(tidy(raw));
  return t ? t.format : null;
}

/** True when the lesson's own answer line says the same answer. */
function lessonSays(beats: TeachBeat[], a: TimeAnswer): boolean {
  const lines: string[] = [];
  for (const b of beats) for (const op of b.board ?? []) if (op.op === 'write' && op.tone === 'answer') lines.push(tidy(op.text));
  if (lines.length === 0) return false;
  const text = lines.join(' ');
  switch (a.kind) {
    case 'clock': {
      const r = new RegExp(TIME_RE, 'gi');
      let m: RegExpExecArray | null;
      while ((m = r.exec(text)) !== null) {
        const t = parseTime(m[1]);
        if (t && t.minutes === a.minutes) return true;
      }
      return false;
    }
    case 'duration': {
      const h = Math.floor(a.minutes / 60);
      const mm = a.minutes % 60;
      return new RegExp(`\\b${h} hours?${mm ? ` ${mm} minutes?` : ''}\\b`).test(text) || (h === 0 && new RegExp(`\\b${mm} min`).test(text));
    }
    case 'hms':
      return new RegExp(`\\b${a.hours} hours?${a.minutes ? ` ${a.minutes} minutes?` : ''}\\b`).test(text);
    case 'number':
      return numbersIn(text).indexOf(a.value) !== -1;
    case 'year':
      return numbersIn(text).indexOf(a.year) !== -1;
    case 'weekday':
      return new RegExp(`\\b${WEEKDAYS[a.day]}\\b`).test(text);
    case 'weekdays':
      return a.days.every((d) => new RegExp(`\\b${WEEKDAYS[d]}\\b`).test(text));
    case 'date':
      return new RegExp(`\\b${a.day}(?:st|nd|rd|th)? ${MONTHS[a.month - 1]}\\b`).test(text);
    default:
      return false;
  }
}

// ── Putting it together ───────────────────────────────────────────────────────

/** Clock-hand angles and compass turns are never this board's. */
const ANGLES = /\bangle\b|\bdegrees?\b|°|\bturns? through\b/i;

function contextOf(questionId: string, beats: TeachBeat[]): Ctx | null {
  if (beats.length < 2) return null;
  const labels: string[] = [];
  for (const op of beats[0].board ?? []) if (op.op === 'write' && op.label) labels.push(tidy(op.text));
  if (labels.length === 0) return null;
  return { id: questionId, beats, head: labels.join(' '), say0: tidy(beats[0].say ?? '') };
}

function attempt(questionId: string, beats: TeachBeat[], correctOptionText: string, node: string | undefined, why: (r: string) => void): LivingLesson<TimeScene> | null {
  if (node !== undefined && !TIME_NODES.has(node)) return null;
  const ctx = contextOf(questionId, beats);
  if (!ctx) { why('no opening label line'); return null; }
  if (ANGLES.test(ctx.head) || ANGLES.test(ctx.say0)) { why('a clock-hand angle (never this board)'); return null; }
  const found = node === HCFLCM
    ? readClock(ctx, keyFormatOf(correctOptionText))
    : readClock(ctx, keyFormatOf(correctOptionText)) ?? readConvert(ctx, tidy(correctOptionText)) ?? readCalendar(ctx);
  if (!found) { why('no time shape matches the opening lines'); return null; }
  if (node === HCFLCM && found.shape !== 'together') { why('only "together again" is taught here in this chapter'); return null; }
  const answered = answeredAt(beats);
  if (answered >= 0 && answered < 1) { why('the lesson answers in its first beat'); return null; }
  if (answered < 0) { why('the lesson writes no answer line'); return null; }
  const scene = found.build();
  if (!scene) { why(`${found.shape}: the builder refused (a span too long, a February with no year, an untidy amount)`); return null; }
  const key = keyAs(scene.answer.kind, correctOptionText);
  if (!key || JSON.stringify(key) !== JSON.stringify(scene.answer)) { why(`${found.shape}: the scene ends on ${scene.answerText}, not the keyed "${correctOptionText}"`); return null; }
  if (!lessonSays(beats, scene.answer)) { why(`${found.shape}: the lesson's answer line does not say ${scene.answerText}`); return null; }
  const problems = timeProblems(scene);
  if (problems.length > 0) { why(`${found.shape}: ${problems.join('; ')}`); return null; }
  return assembleLesson(beats, scene, { beat: 1, op: 0 });
}

export function timeFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<TimeScene> | null {
  return attempt(questionId, beats, correctOptionText, node, () => undefined);
}

/** Why the board made no scene for this lesson (coverage reports and the tests), or null when it made one. */
export function whyNotTime(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): string | null {
  const reasons: string[] = [];
  const lesson = attempt(questionId, beats, correctOptionText, node, (r) => reasons.push(r));
  return lesson ? null : reasons.join(' | ') || 'no shape';
}

/** The shape a lesson reads as (for coverage reports), or null. */
export function timeShapeOf(questionId: string, beats: TeachBeat[], correctOptionText: string): string | null {
  const ctx = contextOf(questionId, beats);
  if (!ctx) return null;
  const found = readClock(ctx, keyFormatOf(correctOptionText)) ?? readConvert(ctx, tidy(correctOptionText)) ?? readCalendar(ctx);
  return found ? found.shape : null;
}
