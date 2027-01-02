/**
 * Changing units on the journey board (second round): a speed given in one unit that the
 * trip needs in another ("36 km/hr" for a train measured in metres and seconds), and trains
 * passing a pole or a man (the train travels its own length). Pure, client-safe.
 *
 * A change of unit is done in two exact steps through "metres in one hour", the way the
 * lessons do it: 36 km/hr → 36 × 1000 = 36000 m in 1 h → 36000 ÷ 3600 = 10 m/s, and
 * 30 m/s → 30 × 3600 = 108000 m in 1 h → 108000 ÷ 1000 = 108 km/hr. Each step multiplies or
 * divides by 1000, 3600 or 60, said out loud ("1 km is 1000 m").
 *
 * The stories read here, and nothing else:
 *   "Train 100 m long, speed 36 km/hr" + "Time to pass a man = ?" (or "Passes a pole in ? seconds")
 *   "Speed 108 km/hr, crosses a pole in 28 seconds" + "Length of train = ? m"
 *   "6 km/hr for 3 minutes" + "Distance = ? metres"
 *   "30 m/s = ? km/hr" (only the unit changes: the board follows it for one hour)
 *   "90 km/hr = ? m/s" (only the unit changes: followed for one hour, 60 × 60 = 3600 seconds, and
 *     the hour's metres shared out over them)
 *   "Leaves 6:45 pm, arrives 9:15 pm" + "Speed 32.5 m/s. Distance = ? km", only when the lesson
 *     has already written the journey time ("Journey time = 2 hours 30 minutes"): the board never
 *     does clock arithmetic itself. A speed already in km/hr ("Speed 54 km/hr") is a plain trip.
 *   "Train 280 m long, speed 72 km/hr" + "Crosses a 260 m bridge in ? seconds" (own length plus
 *     the bridge's), or "... | Crosses the tunnel in 34 seconds. Length = ?" (the scene finds how
 *     far the train moves; the lesson takes the train's own length away)
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { num, parseNum } from './arith';
import { normalise, type Trip } from './story';
import type { DistUnit, JourneyUnits, SpeedUnit, TimeUnit } from './types';

/** How many metres in one of each distance unit (miles are never changed). */
const METRES: Partial<Record<DistUnit, Q>> = { km: R.q(1000), m: R.ONE, cm: R.q(1, 100) };
const SECONDS: Record<TimeUnit, Q> = { h: R.q(3600), min: R.q(60), s: R.ONE };
const SMALLER: DistUnit[] = ['cm', 'm', 'km'];
const BIGGER: TimeUnit[] = ['h', 'min', 's'];

export function speedUnitText(u: SpeedUnit): string {
  return `${u.dist}/${u.time === 'h' ? 'hr' : u.time}`;
}

/** The exact factor that turns a speed in `from` into the same speed in `to`, or null (miles). */
export function speedFactor(from: SpeedUnit, to: SpeedUnit): Q | null {
  const a = METRES[from.dist];
  const b = METRES[to.dist];
  if (!a || !b) return null;
  return R.div(R.div(a, b), R.div(SECONDS[from.time], SECONDS[to.time]));
}

/** The halfway unit of a change: the smaller distance unit, per the bigger time unit ("m in 1 h"). */
export function midUnit(from: SpeedUnit, to: SpeedUnit): SpeedUnit {
  const dist = SMALLER.find((d) => d === from.dist || d === to.dist) as DistUnit;
  const time = BIGGER.find((t) => t === from.time || t === to.time) as TimeUnit;
  return { dist, time };
}

/** The halfway value as the board writes it: "36000 m in 1 h". */
export function midText(v: Q, mid: SpeedUnit): string | null {
  const n = num(v);
  return n === null ? null : `${n} ${mid.dist} in 1 ${mid.time}`;
}

export interface ConvStep {
  /** The ladder line, "36 × 1000 = 36000". */
  line: string;
  /** What it works out. */
  value: Q;
  /** 'dist' changes the distance unit, 'time' the time unit. */
  kind: 'dist' | 'time';
  ratio: Q;
  op: '×' | '÷';
}

/** The two steps of a change of unit (one when only one unit changes), or null when a value has no tidy writing. */
export function convSteps(v: Q, from: SpeedUnit, to: SpeedUnit): ConvStep[] | null {
  const mid = midUnit(from, to);
  const steps: ConvStep[] = [];
  let cur = v;
  let at: SpeedUnit = { ...from };
  const step = (kind: 'dist' | 'time', next: SpeedUnit): boolean => {
    const f = speedFactor(at, next);
    if (!f) return false;
    const up = R.cmp(f, R.ONE) > 0;
    const ratio = up ? f : R.div(R.ONE, f);
    if (ratio.d !== 1) return false;
    const value = R.mul(cur, f);
    const a = num(cur);
    const b = num(value);
    if (a === null || b === null) return false;
    steps.push({ line: `${a} ${up ? '×' : '÷'} ${ratio.n} = ${b}`, value, kind, ratio, op: up ? '×' : '÷' });
    cur = value;
    at = next;
    return true;
  };
  // To the halfway unit (change whichever unit differs from it), then on to the unit wanted.
  if (from.dist !== mid.dist && !step('dist', { dist: mid.dist, time: at.time })) return null;
  if (from.time !== mid.time && !step('time', { dist: at.dist, time: mid.time })) return null;
  if (to.time !== at.time && !step('time', { dist: at.dist, time: to.time })) return null;
  if (to.dist !== at.dist && !step('dist', { dist: to.dist, time: at.time })) return null;
  if (steps.length === 0 || steps.length > 2) return null;
  return steps;
}

// ── Reading ──────────────────────────────────────────────────────────────────

const N = '(\\d+(?:\\.\\d+)?)';
const SPEED = `${N} (km|m|cm)/(hr|h|min|s)`;

function tuOf(t: string): TimeUnit {
  return t === 'hr' || t === 'h' ? 'h' : (t as TimeUnit);
}

function unitsOf(dist: DistUnit, time: TimeUnit): JourneyUnits {
  return { dist, time, speed: speedUnitText({ dist, time }) };
}

/**
 * A story whose one speed must change unit, as a one-leg trip in the units the question asks
 * for; null when it is not one of the shapes above. `labels` are the lesson's own word lines
 * (for a journey time it has already worked out).
 */
export function parseConverted(storyLines: string[], labels: string[]): Trip | null {
  const raw = storyLines.join(' | ').toLowerCase();
  const text = storyLines.map((l) => normalise(l).trim().replace(/[.:]$/, '')).join(' | ');
  let m: RegExpExecArray | null;
  const q = (s: string) => parseNum(s) as Q;
  const leg = (p: { dist: Q | null; time: Q | null; speed: Q; timeGiven: boolean }) => ({
    kind: 'move' as const, dist: p.dist, time: p.time, speed: p.speed, distFrom: p.dist ? ('given' as const) : ('computed' as const),
    timeGiven: p.timeGiven, speedGiven: false,
  });
  const finish = (
    u: JourneyUnits, from: SpeedUnit, v: Q, l: { dist: Q | null; time: Q | null; timeGiven: boolean },
    extra: Partial<Trip> = {},
  ): Trip | null => {
    const f = speedFactor(from, { dist: u.dist, time: u.time });
    if (!f || (from.dist === u.dist && from.time === u.time)) return null;
    const s = R.mul(v, f);
    const dist = l.dist ?? (l.time ? R.mul(s, l.time) : null);
    const time = l.time ?? (l.dist ? R.div(l.dist, s) : null);
    if (!dist || !time || R.sign(dist) <= 0 || R.sign(time) <= 0) return null;
    return {
      units: u, total: null, base: null, asks: null,
      legs: [{ ...leg({ dist: l.dist, time: l.time, speed: s, timeGiven: l.timeGiven }), dist, time }],
      conv: { from: v, unit: from },
      ...extra,
    };
  };

  // A train passing a pole or a man: it travels its own length.
  if ((m = new RegExp(`^train ${N} m long, speed ${SPEED} \\| (?:time to pass a (pole|man) = \\?|passes a (pole|man) in \\? (?:s|seconds))$`).exec(text))) {
    const [, len, v, du, tu, past1, past2] = m;
    return finish(unitsOf('m', 's'), { dist: du as DistUnit, time: tuOf(tu) }, q(v), { dist: q(len), time: null, timeGiven: false },
      { train: { length: q(len), past: (past1 || past2) as 'pole' | 'man' } });
  }
  // A train crossing a platform, bridge or tunnel: it travels its own length plus the other.
  if ((m = new RegExp(`^train ${N} m long, speed ${SPEED} \\| crosses a ${N} m (platform|bridge|tunnel) in \\? (?:s|seconds)$`).exec(text))) {
    const [, len, v, du, tu, other, what] = m;
    const D = R.add(q(len), q(other));
    const t = finish(unitsOf('m', 's'), { dist: du as DistUnit, time: tuOf(tu) }, q(v), { dist: D, time: null, timeGiven: false },
      { cross: { length: q(len), other: q(other), what: what as 'platform' | 'bridge' | 'tunnel' } });
    // The distance is worked out (the two lengths added), not given.
    if (t) t.legs[0].distFrom = 'computed';
    return t;
  }
  // The same, with the other length asked: how far the train moves in the time, less its own length.
  if ((m = new RegExp(`^train ${N} m long, speed ${SPEED} \\| crosses the (platform|bridge|tunnel) in ${N} s\\. length = \\?$`).exec(text))) {
    const [, len, v, du, tu, what, secs] = m;
    const t = finish(unitsOf('m', 's'), { dist: du as DistUnit, time: tuOf(tu) }, q(v), { dist: null, time: q(secs), timeGiven: true });
    if (!t) return null;
    const other = R.sub(t.legs[0].dist as Q, q(len));
    if (R.sign(other) <= 0) return null;
    return { ...t, cross: { length: q(len), other, what: what as 'platform' | 'bridge' | 'tunnel', find: 'other' } };
  }
  if ((m = new RegExp(`^speed ${SPEED}, crosses a (pole|man) in ${N} s \\| length of (?:the )?train = \\? m$`).exec(text))) {
    const [, v, du, tu, past, secs] = m;
    const t = finishTrain(finish(unitsOf('m', 's'), { dist: du as DistUnit, time: tuOf(tu) }, q(v), { dist: null, time: q(secs), timeGiven: true }), past);
    return t;
  }
  // A speed for a time, the distance asked in another unit.
  if ((m = new RegExp(`^${SPEED} for ${N} (h|min|s) \\| distance = \\? (km|m|cm)$`).exec(text))) {
    const [, v, du, tu, t, tUnit, askDist] = m;
    return finish(unitsOf(askDist as DistUnit, tUnit as TimeUnit), { dist: du as DistUnit, time: tuOf(tu) }, q(v), { dist: null, time: q(t), timeGiven: true });
  }
  // Only the unit changes: follow it for one hour.
  if ((m = new RegExp(`^${SPEED} = \\? (km|m|cm)/(hr|h|min|s)$`).exec(text))) {
    const [, v, du, tu, toDist, toTime] = m;
    const to = { dist: toDist as DistUnit, time: tuOf(toTime) };
    const from = { dist: du as DistUnit, time: tuOf(tu) };
    if (to.time === 'h') {
      return finish(unitsOf(to.dist, 'h'), from, q(v), { dist: null, time: R.ONE, timeGiven: true }, { pure: true });
    }
    // Per hour into per second (or minute): follow it for one whole hour, written in the smaller
    // time unit (3600 s), then share that hour's distance out over it ("90 km/hr = ? m/s").
    if (from.time !== 'h' || to.time !== 's') return null;
    return finish(unitsOf(to.dist, to.time), from, q(v), { dist: null, time: R.div(SECONDS.h, SECONDS[to.time]), timeGiven: true }, { pure: true });
  }
  // A clock-to-clock trip, when the lesson has already written the journey time.
  if (/^leaves \d{1,2}:\d{2} ?[ap]\.?m\.?, arrives \d{1,2}:\d{2} ?[ap]\.?m\.? \| /.test(raw)
    && (m = new RegExp(`\\| speed ${SPEED}\\. distance = \\? (km|m)$`).exec(text))) {
    const [, v, du, tu, askDist] = m;
    const time = journeyTime(labels);
    if (!time) return null;
    const from = { dist: du as DistUnit, time: tuOf(tu) };
    if (from.dist === askDist && from.time === 'h') {
      // The speed is already in the units asked for: an ordinary trip of one leg, its time the lesson's.
      const speed = q(v);
      return {
        units: unitsOf(from.dist, 'h'), total: null, base: null, asks: 'dist',
        legs: [{ ...leg({ dist: null, time, speed, timeGiven: true }), dist: R.mul(speed, time), speedGiven: true }],
      };
    }
    return finish(unitsOf(askDist as DistUnit, 'h'), from, q(v), { dist: null, time, timeGiven: true });
  }
  return null;
}

function finishTrain(t: Trip | null, past: string): Trip | null {
  if (!t) return null;
  const l = t.legs[0];
  return { ...t, train: { length: l.dist as Q, past: past as 'pole' | 'man' } };
}

/** "Journey time = 2 hours 30 minutes" (or "Flying time = …"), in hours, from the lesson's own lines. */
function journeyTime(labels: string[]): Q | null {
  for (const l of labels) {
    const m = /^(?:journey|flying) time = (\d+) h(?: (\d+) min)?$/.exec(normalise(l).trim());
    if (m) return R.add(R.q(Number(m[1])), R.q(Number(m[2] ?? 0), 60));
  }
  return null;
}

/** The label a clock-to-clock story takes its time from, so the scene can start after it. */
export function journeyTimeLabel(text: string): boolean {
  return /^(?:journey|flying) time = (\d+) h(?: (\d+) min)?$/.test(normalise(text).trim());
}
