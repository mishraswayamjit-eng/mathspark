/**
 * The time board's answers, worked out from a problem (`TimeSpec`) in two independent ways.
 *
 *   solve       the way the scenes teach it (running minutes; counting days month by month);
 *   solveAgain  a second route for the truth rules: weekdays by Zeller's congruence, dates by
 *               day numbers, clock times by hours and minutes apart, conversions backwards.
 *
 * A scene may be shown only when both agree with each other, with the scene's own answer and
 * with the keyed answer (./fromLesson.ts, ./checks.ts). Whole numbers only.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import {
  addDays, dayNumber, daysBetween, leapDayInYearAfter, monthLength, shiftWeekday, validDate,
  weekdayFromAnchor, zellerWeekday, type CalDate,
} from './calendar';
import { DAY, UNIT_NEXT, mod } from './clock';
import type { TimeAnswer, TimeSpec } from './types';

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
}

export function lcm(ns: number[]): number {
  return ns.reduce((a, b) => (a / gcd(a, b)) * b, 1);
}

/** The year steps from `anchor` (with a year) to the same date in `year`: 1, or 2 across a 29 February. */
export function yearSteps(anchor: CalDate, year: number): number[] | null {
  if (anchor.year === null || year <= anchor.year) return null;
  if (anchor.month === 2 && anchor.day === 29) return null;
  const out: number[] = [];
  for (let y = anchor.year; y < year; y++) out.push(leapDayInYearAfter({ year: y, month: anchor.month, day: anchor.day }) ? 2 : 1);
  return out;
}

/** The first date, from the 1st of its month, with the weekday `want` in a month whose 1st is `first`. */
export function firstWith(first: number, want: number): number {
  return 1 + mod(want - first, 7);
}

/** The answer, the way the scenes work it out. Null when the problem is not one the board can teach. */
export function solve(spec: TimeSpec): TimeAnswer | null {
  switch (spec.shape) {
    case 'arrival':
      return { kind: 'clock', minutes: mod(spec.start + spec.add, DAY), format: spec.keyFormat };
    case 'duration':
      return { kind: 'duration', minutes: mod(spec.end - spec.start, DAY) };
    case 'twentyFour':
      return { kind: 'clock', minutes: spec.time, format: spec.from === '12' ? '24' : '12' };
    case 'fastSlow': {
      const hours = (spec.at - spec.set) / 60;
      const off = spec.unit === 'minute' ? hours * spec.perHour : (hours * spec.perHour) / 60;
      if (!Number.isInteger(hours) || !Number.isInteger(off)) return null;
      return { kind: 'clock', minutes: mod(spec.at + (spec.gains ? off : -off), DAY), format: '12' };
    }
    case 'together':
      return { kind: 'clock', minutes: mod(spec.start + lcm(spec.every), DAY), format: '12' };
    case 'convert': {
      const next = UNIT_NEXT[spec.big];
      if (!next || next.smaller !== spec.small) return null;
      if (spec.toSmall) return { kind: 'number', value: spec.bigCount * next.factor + spec.smallCount };
      const total = spec.bigCount; // a one-unit amount in the small unit
      const h = Math.floor(total / next.factor);
      const m = total - h * next.factor;
      return { kind: 'hms', hours: h, minutes: m };
    }
    case 'weekdayAfter': {
      if (spec.anchor.month === 0 || spec.target.month === 0) {
        // A month the question does not name: both dates in it, so the gap is just the difference.
        if (spec.anchor.month !== 0 || spec.target.month !== 0) return null;
        return { kind: 'weekday', day: shiftWeekday(spec.anchorWeekday, spec.target.day - spec.anchor.day) };
      }
      const w = weekdayFromAnchor(spec.anchor, spec.anchorWeekday, spec.target);
      return w === null ? null : { kind: 'weekday', day: w };
    }
    case 'daysFromToday':
      return { kind: 'weekday', day: shiftWeekday(spec.weekday, spec.days) };
    case 'sameDateLater': {
      const steps = yearSteps(spec.anchor, spec.year);
      if (!steps) return null;
      return { kind: 'weekday', day: shiftWeekday(spec.anchorWeekday, steps.reduce((a, b) => a + b, 0)) };
    }
    case 'yearOnWeekday': {
      if (spec.anchor.year === null) return null;
      let w = spec.anchorWeekday;
      for (let y = spec.anchor.year; y < spec.anchor.year + 12; y++) {
        w = shiftWeekday(w, leapDayInYearAfter({ year: y, month: spec.anchor.month, day: spec.anchor.day }) ? 2 : 1);
        if (w === spec.want) return { kind: 'year', year: y + 1 };
      }
      return null;
    }
    case 'dateAfter': {
      const d = addDays(spec.start, spec.days);
      return d ? { kind: 'date', month: d.month, day: d.day } : null;
    }
    case 'daysBetween': {
      const n = daysBetween(spec.from, spec.to);
      if (n === null || n < 0) return null;
      return { kind: 'number', value: n + (spec.countFirst ? 1 : 0) };
    }
    case 'weekdayCount': {
      const f = firstWith(spec.first, spec.want);
      return { kind: 'number', value: f > spec.length ? 0 : Math.floor((spec.length - f) / 7) + 1 };
    }
    case 'fiveTimes': {
      const len = monthLength(spec.anchor.year, spec.anchor.month);
      if (len === null) return null;
      const first = shiftWeekday(spec.anchorWeekday, -(spec.anchor.day - 1));
      const days: number[] = [];
      for (let d = 29; d <= len; d++) days.push(shiftWeekday(first, d - 1));
      return { kind: 'weekdays', days: days.sort((a, b) => a - b) };
    }
    default:
      return null;
  }
}

/** Day number of a date with no year in a year that gives the same count (no 29 February involved). */
function dn(d: CalDate, fallbackYear: number): number {
  return dayNumber(d.year ?? fallbackYear, d.month, d.day);
}

/** The answer by a second route, for the truth rules. Null when that route cannot be taken. */
export function solveAgain(spec: TimeSpec): TimeAnswer | null {
  switch (spec.shape) {
    case 'arrival': {
      // Hours and minutes added separately, with a carry.
      const h0 = Math.floor(spec.start / 60);
      const m0 = spec.start % 60;
      const mins = m0 + (spec.add % 60);
      const hours = h0 + Math.floor(spec.add / 60) + Math.floor(mins / 60);
      return { kind: 'clock', minutes: (hours % 24) * 60 + (mins % 60), format: spec.keyFormat };
    }
    case 'duration': {
      // Up to midnight, then on from midnight, when the end is earlier on the clock.
      const d = spec.end >= spec.start ? spec.end - spec.start : (DAY - spec.start) + spec.end;
      return { kind: 'duration', minutes: d };
    }
    case 'twentyFour':
      return { kind: 'clock', minutes: Math.floor(spec.time / 60) * 60 + (spec.time % 60), format: spec.from === '12' ? '24' : '12' };
    case 'fastSlow': {
      // The odd clock runs 60 ± g minutes in each real hour.
      const hours = (spec.at - spec.set) / 60;
      if (!Number.isInteger(hours)) return null;
      const perHourSeconds = 3600 + (spec.gains ? 1 : -1) * (spec.unit === 'minute' ? spec.perHour * 60 : spec.perHour);
      const runSeconds = hours * perHourSeconds;
      if (runSeconds % 60 !== 0) return null;
      return { kind: 'clock', minutes: mod(spec.set + runSeconds / 60, DAY), format: '12' };
    }
    case 'together': {
      // Walk in steps of the biggest until every one divides.
      const big = Math.max(...spec.every);
      let t = big;
      while (!spec.every.every((e) => t % e === 0)) t += big;
      return { kind: 'clock', minutes: mod(spec.start + t, DAY), format: '12' };
    }
    case 'convert': {
      const next = UNIT_NEXT[spec.big];
      if (!next) return null;
      if (spec.toSmall) {
        let v = spec.smallCount;
        for (let i = 0; i < spec.bigCount; i++) v += next.factor;
        return { kind: 'number', value: v };
      }
      let left = spec.bigCount;
      let h = 0;
      while (left >= next.factor) { left -= next.factor; h += 1; }
      return { kind: 'hms', hours: h, minutes: left };
    }
    case 'weekdayAfter': {
      const t = spec.target;
      if (t.month === 0 || spec.anchor.month === 0) {
        // Step one day at a time from the given date, forward or back.
        if (t.month !== 0 || spec.anchor.month !== 0) return null;
        let w = spec.anchorWeekday;
        const dir = t.day >= spec.anchor.day ? 1 : 6;
        for (let d = spec.anchor.day; d !== t.day; d += t.day >= spec.anchor.day ? 1 : -1) w = (w + dir) % 7;
        return { kind: 'weekday', day: w };
      }
      if (t.year !== null) return { kind: 'weekday', day: zellerWeekday(t.year, t.month, t.day) };
      // No year: the gap is the same in any ordinary year (the board refused a span across February).
      if (!validDate(t)) return null;
      const gap = dn(t, 2001) - dn(spec.anchor, 2001);
      return { kind: 'weekday', day: ((spec.anchorWeekday + gap) % 7 + 7) % 7 };
    }
    case 'daysFromToday': {
      let w = spec.weekday;
      for (let i = 0; i < spec.days; i++) w = (w + 1) % 7;
      return { kind: 'weekday', day: w };
    }
    case 'sameDateLater': {
      const a = spec.anchor;
      if (a.year === null) return null;
      const anchorZ = zellerWeekday(a.year, a.month, a.day);
      if (anchorZ !== spec.anchorWeekday) return null; // a question whose own dates do not agree
      return { kind: 'weekday', day: zellerWeekday(spec.year, a.month, a.day) };
    }
    case 'yearOnWeekday': {
      const a = spec.anchor;
      if (a.year === null || zellerWeekday(a.year, a.month, a.day) !== spec.anchorWeekday) return null;
      for (let y = a.year + 1; y < a.year + 12; y++) if (zellerWeekday(y, a.month, a.day) === spec.want) return { kind: 'year', year: y };
      return null;
    }
    case 'dateAfter': {
      const s = spec.start;
      const landIn = (year: number): TimeAnswer | null => {
        const target = dayNumber(year, s.month, s.day) + spec.days;
        for (let y = year; y <= year + 1; y++) {
          for (let m = 1; m <= 12; m++) {
            const len = monthLength(y, m) as number;
            const first = dayNumber(y, m, 1);
            if (target >= first && target < first + len) return { kind: 'date', month: m, day: target - first + 1 };
          }
        }
        return null;
      };
      if (s.year !== null) return landIn(s.year);
      // No year: only safe when an ordinary year and a leap year land on the same date, and the
      // span stays inside one year.
      const a = landIn(2001);
      const b = landIn(2004);
      if (!a || !b || JSON.stringify(a) !== JSON.stringify(b) || a.kind !== 'date') return null;
      if (a.month * 100 + a.day < s.month * 100 + s.day) return null;
      return a;
    }
    case 'daysBetween': {
      const { from, to } = spec;
      if ((from.year === null) !== (to.year === null)) return null;
      let n = 0;
      let cur: CalDate = { ...from };
      // Count on one day at a time (short spans only).
      for (let i = 0; i < 800 && !(cur.month === to.month && cur.day === to.day && cur.year === to.year); i++) {
        const next = addDays(cur, 1);
        if (!next) return null;
        cur = next;
        n += 1;
      }
      if (!(cur.month === to.month && cur.day === to.day && cur.year === to.year)) return null;
      return { kind: 'number', value: n + (spec.countFirst ? 1 : 0) };
    }
    case 'weekdayCount': {
      let n = 0;
      for (let d = 1; d <= spec.length; d++) if ((spec.first + d - 1) % 7 === spec.want) n += 1;
      return { kind: 'number', value: n };
    }
    case 'fiveTimes': {
      const a = spec.anchor;
      const len = monthLength(a.year, a.month);
      if (len === null || a.year === null) return null;
      if (zellerWeekday(a.year, a.month, a.day) !== spec.anchorWeekday) return null;
      const counts = [0, 0, 0, 0, 0, 0, 0];
      for (let d = 1; d <= len; d++) counts[zellerWeekday(a.year, a.month, d)] += 1;
      return { kind: 'weekdays', days: counts.map((c, i) => (c === 5 ? i : -1)).filter((i) => i >= 0) };
    }
    default:
      return null;
  }
}

export function sameAnswer(a: TimeAnswer | null, b: TimeAnswer | null): boolean {
  if (!a || !b || a.kind !== b.kind) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}
