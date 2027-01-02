/**
 * Reads a speed lesson's story lines (the short "given" lines it writes first, e.g.
 * "90 km at 60 km/hr → 30-minute break →", "the rest at 60 km/hr") into a trip: the
 * legs in order, each with what the story says about its distance, time and speed, in
 * one set of base units. Then works out every leg exactly.
 *
 * It is strict on purpose: every clause must be one of the shapes below, or the whole
 * story is refused (null) and the ordinary lesson plays. Two named movers, a clock-to-clock
 * span, a unit change, a perimeter: all refused here (pair.ts and convert.ts read some of
 * them). A stop marked "(not counted)" is read and flagged excluded. Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { parseNum } from './arith';
import type { DistUnit, JourneyUnits, SpeedUnit, TimeUnit } from './types';

/** How a leg's distance is known. */
export type DistFrom = 'given' | 'half' | 'rest' | 'base' | 'previous' | 'computed';

export interface TripLeg {
  kind: 'move' | 'stop';
  dist: Q | null;
  time: Q | null;
  speed: Q | null;
  distFrom: DistFrom;
  timeGiven: boolean;
  speedGiven: boolean;
  /** The time as the story wrote it, in minutes, when it wrote minutes (a base-hours trip). */
  givenMinutes?: Q;
  /** A stop the question leaves out of the time ("not counted"). */
  excluded?: boolean;
  /** "Back: 18 km/hr slower": this leg's speed is the leg before's speed plus this (negative when slower). */
  speedDelta?: Q;
}

export interface Trip {
  units: JourneyUnits;
  legs: TripLeg[];
  /** The whole trip's distance, when the story gives it ("270 km in all"). */
  total: Q | null;
  /** One way, when the story gives it ("Ground: 4 km from home", "18 km to the station"). */
  base: Q | null;
  /** What the story's question clause asks, when it has one. */
  asks: 'time' | 'dist' | 'speed' | 'avg' | 'piece' | null;
  /** The one leg's speed as the story gives it, in another unit (convert.ts). */
  conv?: { from: Q; unit: SpeedUnit };
  /** Only the unit changes: the leg is the speed followed for one hour. */
  pure?: boolean;
  /** A train passing a pole or a man. */
  train?: { length: Q; past: 'pole' | 'man' };
  /** A train crossing a platform, bridge or tunnel (convert.ts): its own length plus the other. */
  cross?: { length: Q; other: Q; what: 'platform' | 'bridge' | 'tunnel'; find?: 'other' };
  /** "32 m in 4 min", then "distance in 25 min = ?": the one leg is the asked time at the sample's speed. */
  sample?: { dist: Q; time: Q; hours?: Q };
  /** Another mover: the whole distance in the same whole time at one steady speed (set by fromLesson.ts). */
  twin?: { name: string; dist: Q };
}

// ── Normalising ──────────────────────────────────────────────────────────────

const N = '(\\d+(?:\\.\\d+)?)';
const DU = '(km|m|cm|miles)';
const TU = '(h|min|s)';
const SPEED = `${N} (km|m|cm|miles)/(hr|h|min|s)`;
const TIME = `${N} ${TU}(?: ${N} (min|s))?`;
const DIST = `${N} ${DU}`;

export function normalise(text: string): string {
  return ` ${text.toLowerCase()} `
    .replace(/[–—]/g, '-')
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/\bkilomet(?:re|er)s?\b/g, 'km')
    .replace(/\bcentimet(?:re|er)s?\b/g, 'cm')
    .replace(/\bmet(?:re|er)s?\b/g, 'm')
    .replace(/\bmile\b/g, 'miles')
    .replace(/\bkm\s*(?:\/\s*hr?|\/\s*hour|ph|per hour|an hour|every hour|each hour)\b/g, 'km/hr')
    .replace(/\b(m|cm|km|miles)\s*(?:\/\s*sec(?:ond)?|\/\s*s|per second|every second|each second|a second)\b/g, '$1/s')
    .replace(/\b(m|cm|km|miles)\s*(?:\/\s*min(?:ute)?|per minute|every minute|each minute|a minute)\b/g, '$1/min')
    .replace(/\b(m|cm|miles)\s*(?:\/\s*hr?|per hour|every hour|an hour)\b/g, '$1/hr')
    .replace(/(\d+)-(minute|hour|second)\b/g, '$1 $2')
    .replace(/\/(?:hours?|hrs?)\b/g, '/h')
    .replace(/(\d)\s*(?:hours?|hrs?)\b/g, '$1 h')
    .replace(/(\d)\s*(?:minutes?|mins?)\b/g, '$1 min')
    .replace(/(\d)\s*(?:seconds?|secs?)\b/g, '$1 s')
    // "Downstream, same route: 12 km/hr" comes back the way it went: kept as a mark.
    .replace(/,?\s*(?:the )?same (?:route|way)\b/g, ' ~same')
    // A departure time plays no part in the trip.
    .replace(/\b(?:leaves|leaving|starts?)(?: at)? \d{1,2}:\d{2}(?: ?[ap]\.?m\.?)?:?/g, ',')
    // "450 km: 75 km/hr for 3 hr, ..." is the whole trip, then its parts.
    .replace(/^ (\d+(?:\.\d+)? (?:km|m|cm|miles)): /, ' $1 in all, ')
    .replace(/\s+/g, ' ');
}

interface Clause {
  text: string;
  question: boolean;
}

function clauses(lines: string[]): Clause[] | null {
  const out: Clause[] = [];
  for (const raw of lines) {
    const t = normalise(raw).replace(/→/g, ',').replace(/\bthen\b/g, ',').replace(/;/g, ',');
    // Sentences end at "." (not a decimal point); a part with "?" in it is the question.
    for (const s of t.split(/\.(?!\d)/)) {
      for (const part of s.split(',')) {
        const question = part.includes('?');
        const c = part.replace(/\?/g, ' ').replace(/\s+/g, ' ').trim().replace(/[:.=]\s*$/, '').trim();
        if (c) out.push({ text: c, question });
      }
    }
  }
  return out.length > 0 ? out : null;
}

// ── Units ────────────────────────────────────────────────────────────────────

interface Speed { v: Q; du: DistUnit; tu: TimeUnit }
interface Time { v: Q; tu: TimeUnit; minutes: Q | null }
interface Dist { v: Q; du: DistUnit }

const SECONDS: Record<TimeUnit, number> = { h: 3600, min: 60, s: 1 };

function q(text: string): Q {
  return parseNum(text) as Q;
}

function timeOf(m: RegExpExecArray, at: number): Time {
  const v = q(m[at]);
  const tu = m[at + 1] as TimeUnit;
  if (m[at + 2]) {
    // "1 h 30 min", "24 min 40 s": in the smaller unit's terms of the bigger unit.
    const small = m[at + 3] as TimeUnit;
    const extra = R.div(R.mul(q(m[at + 2]), R.q(SECONDS[small])), R.q(SECONDS[tu]));
    const total = R.add(v, extra);
    return { v: total, tu, minutes: tu === 'h' ? R.mul(total, R.q(60)) : null };
  }
  return { v, tu, minutes: tu === 'min' ? v : null };
}

function inUnit(t: Time, unit: TimeUnit): Q {
  return R.div(R.mul(t.v, R.q(SECONDS[t.tu])), R.q(SECONDS[unit]));
}

// ── Parsing ──────────────────────────────────────────────────────────────────

interface RawLeg {
  kind: 'move' | 'stop';
  dist: Dist | null;
  distFrom: DistFrom;
  speed: Speed | null;
  /** "at 60" with no unit: a speed in the trip's own units. */
  bareSpeed: Q | null;
  time: Time | null;
  excluded?: boolean;
  /** "18 km/hr slower" (negative) or "faster": a change from the leg before's speed. */
  delta?: Speed & { sign: 1 | -1 };
  /** The speed is worked out from the story's sample distance and time (not given). */
  sampled?: boolean;
}

/** Tags a clause may start with ("Out: 6 km/hr for 20 minutes"). A person's name means two movers: refused. */
const TAGS = new Set([
  'out', 'there', 'back', 'return', 'upstream', 'downstream', 'across', 'river', 'ground', 'dhaba', 'park',
  'station', 'library', 'market', 'temple', 'school', 'track', 'road', 'way',
]);

const re = (s: string) => new RegExp('^' + s + '$');

export function parseTrip(storyLines: string[]): Trip | null {
  const cs = clauses(storyLines);
  if (!cs) return null;
  const legs: RawLeg[] = [];
  let total: Dist | null = null;
  let base: Dist | null = null;
  let asks: Trip['asks'] = null;
  let askTime: Time | null = null;
  const move = (p: Partial<RawLeg>): RawLeg => ({ kind: 'move', dist: null, distFrom: 'given', speed: null, bareSpeed: null, time: null, ...p });
  const speedOf = (m: RegExpExecArray, at: number): Speed => ({
    v: q(m[at]), du: m[at + 1] as DistUnit, tu: (m[at + 2] === 'hr' || m[at + 2] === 'h' ? 'h' : m[at + 2]) as TimeUnit,
  });

  for (const { text, question } of cs) {
    const sameRoute = /~same/.test(text);
    let c = text.replace(/\s*~same/g, '').trim();
    let tag: string | null = null;
    const tm = /^([a-z' ]+): (.+)$/.exec(c);
    if (tm) {
      tag = tm[1].trim();
      c = tm[2].trim();
      if (!TAGS.has(tag)) return null;
    }
    let m: RegExpExecArray | null;
    if (question) {
      if (/\b(average speed)\b/.test(c)) asks = 'avg';
      else if ((m = re(`(?:time|how long)(?: to [a-z]+| for)? ${DIST}`).exec(c))) {
        const last = [...legs].reverse().find((l) => l.kind === 'move');
        if (!last || last.dist) return null;
        last.dist = { v: q(m[1]), du: m[2] as DistUnit };
        asks = 'time';
      } else if (/^(?:time|how long|time = |time in min)/.test(c) || c === 'time') asks = 'time';
      // "Arrives at = ?": a clock time, which the lesson itself reaches from the trip's time.
      else if (/^(?:arrives|arrival|reaches)(?: at)?(?: =)?$/.test(c)) asks = 'time';
      // "Distance in 25 minutes = ?" after "32 m in 4 minutes": the same speed for another time.
      else if ((m = re(`(?:distance|how far) in ${TIME}(?: = (?:km|m|cm|miles))?`).exec(c))) {
        if (askTime) return null;
        askTime = timeOf(m, 1);
        asks = 'dist';
      } else if (/^(?:how far|distance)/.test(c)) asks = 'dist';
      else if (/^(?:speed|(?:km|m|cm)\/(?:hr|s|min))\b/.test(c)) asks = 'speed';
      else if (re(`(?:km|m|cm) in 1 ${TU}`).test(c)) asks = 'piece';
      else return null;
      continue;
    }
    if (re('(?:leaves|leaving|starts?)(?: at)? \\d{1,2}:\\d{2}(?: ?[ap]\\.?m\\.?)?').test(c)) continue;
    if ((m = re(`${DIST} in all`).exec(c)) || (m = re(`${DIST}`).exec(c))) {
      if (total || tag) return null;
      total = { v: q(m[1]), du: m[2] as DistUnit };
      continue;
    }
    if ((m = re(`${DIST} (?:away|wide|from home|from [a-z' ]+|to the [a-z]+)`).exec(c))) {
      if (base) return null;
      base = { v: q(m[1]), du: m[2] as DistUnit };
      continue;
    }
    if ((m = re(`${DIST}(?: (?:downstream|upstream|there|back|across))? at ${SPEED}`).exec(c))) {
      legs.push(move({ dist: { v: q(m[1]), du: m[2] as DistUnit }, speed: speedOf(m, 3) }));
      continue;
    }
    if (total && (m = re(`${N} at ${N}`).exec(c))) {
      // "150 km: 60 at 40, ...": the trip's own units.
      legs.push(move({ dist: { v: q(m[1]), du: total.du }, bareSpeed: q(m[2]) }));
      continue;
    }
    if ((m = re(`${DIST}(?: (?:downstream|upstream|there|back|across))? at ${N}`).exec(c))) {
      legs.push(move({ dist: { v: q(m[1]), du: m[2] as DistUnit }, bareSpeed: q(m[3]) }));
      continue;
    }
    if ((m = re(`(?:at )?${SPEED}(?: for)? ${TIME}`).exec(c))) {
      if (tag === 'back' || tag === 'return') return null;
      legs.push(move({ speed: speedOf(m, 1), time: timeOf(m, 4) }));
      continue;
    }
    if ((m = re(`${DIST}(?: (?:downstream|upstream|there|back|across))? in ${TIME}`).exec(c))) {
      legs.push(move({ dist: { v: q(m[1]), du: m[2] as DistUnit }, time: timeOf(m, 3) }));
      continue;
    }
    if ((m = re(`(?:a )?${TIME} (?:break|stop|halt|chai break|rest)`).exec(c))
      || (m = re(`(?:stops?|stop for|break|break for|chai|chai for|lunch|lunch for|a stop of)(?: for)? ${TIME}`).exec(c))) {
      legs.push({ kind: 'stop', dist: null, distFrom: 'given', speed: null, bareSpeed: null, time: timeOf(m, 1) });
      continue;
    }
    // "1 h of prayers (not counted)", "30 min at the temple (not counted)": a stop the question leaves out.
    if ((m = re(`${TIME} (?:of [a-z]+|at the [a-z]+)( \\(not counted\\))?`).exec(c))) {
      legs.push({ kind: 'stop', dist: null, distFrom: 'given', speed: null, bareSpeed: null, time: timeOf(m, 1), excluded: !!m[5] || undefined });
      continue;
    }
    if ((m = re(`(?:the )?rest at ${SPEED}`).exec(c))) {
      legs.push(move({ distFrom: 'rest', speed: speedOf(m, 1) }));
      continue;
    }
    if ((m = re(`(?:the )?rest at ${N}`).exec(c))) {
      legs.push(move({ distFrom: 'rest', bareSpeed: q(m[1]) }));
      continue;
    }
    if ((m = re(`(?:the )?(?:first|second) half at ${SPEED}`).exec(c))) {
      legs.push(move({ distFrom: 'half', speed: speedOf(m, 1) }));
      continue;
    }
    if ((m = re(`(?:[a-z]+ )?(?:there|across|out) at ${SPEED}`).exec(c))) {
      legs.push(move({ distFrom: 'base', speed: speedOf(m, 1) }));
      continue;
    }
    // "Back: 18 km/hr slower": the same road back, at the first speed changed by this much.
    if ((tag === 'back' || tag === 'return') && (m = re(`${SPEED} (slower|faster)`).exec(c))) {
      legs.push(move({ distFrom: 'previous', delta: { ...speedOf(m, 1), sign: m[4] === 'slower' ? -1 : 1 } }));
      continue;
    }
    if ((m = re(`(?:[a-z]+ )?back at ${SPEED}`).exec(c)) || ((tag === 'back' || tag === 'return') && (m = re(SPEED).exec(c)))
      || (sameRoute && (tag === 'upstream' || tag === 'downstream') && legs.some((l) => l.kind === 'move') && (m = re(SPEED).exec(c)))) {
      legs.push(move({ distFrom: 'previous', speed: speedOf(m, 1) }));
      continue;
    }
    if (!tag && (m = re(SPEED).exec(c))) {
      legs.push(move({ speed: speedOf(m, 1) }));
      continue;
    }
    if ((m = re(`for ${TIME}`).exec(c))) {
      const last = legs[legs.length - 1];
      if (!last || last.kind !== 'move' || last.time) return null;
      last.time = timeOf(m, 1);
      continue;
    }
    return null;
  }
  // The asked time at the same speed as the story's one sample: "32 m in 4 min" is the speed, not a leg.
  // Any other story with a time in its question is read as before (the question's time plays no part).
  const s = legs[0];
  const sampleShaped = !!askTime && legs.length === 1 && !total && !base && s.kind === 'move' && !!s.dist && !!s.time
    && !s.speed && !s.bareSpeed && s.distFrom === 'given' && R.sign(s.dist.v) > 0 && R.sign(s.time.v) > 0;
  if (!askTime || !sampleShaped || !s.dist || !s.time) return resolve(legs, total, base, asks);
  // An hour-based question on a minutes sample ("in 1 hour" after "in 6 minutes") keeps its hours for the ladder.
  const sample = { dist: s.dist.v, time: s.time.v, ...(askTime.tu === 'h' && s.time.tu === 'min' ? { hours: askTime.v } : {}) };
  const speed: Speed = { v: R.div(s.dist.v, s.time.v), du: s.dist.du, tu: s.time.tu };
  const trip = resolve([move({ speed, time: askTime, sampled: true })], null, null, asks);
  // The trip is measured in the sample's own units (its speed's), so the sample needs no change.
  if (!trip || trip.units.time !== s.time.tu || trip.units.dist !== s.dist.du) return null;
  trip.sample = sample;
  return trip;
}

// ── Working it out ───────────────────────────────────────────────────────────

function resolve(raw: RawLeg[], total: Dist | null, base: Dist | null, asks: Trip['asks']): Trip | null {
  const moves = raw.filter((l) => l.kind === 'move');
  if (moves.length === 0 || raw.length > 6) return null;
  if (raw[0].kind === 'stop' || raw[raw.length - 1].kind === 'stop') return null;
  if (raw.some((l, i) => i > 0 && l.kind === 'stop' && raw[i - 1].kind === 'stop')) return null;

  // One distance unit and one speed unit for the whole trip.
  const speeds = moves.flatMap((l) => [l.speed, l.delta ?? null]).filter((s): s is Speed => !!s);
  const dists = [...moves.map((l) => l.dist), total, base].filter((d): d is Dist => !!d);
  const du = speeds[0]?.du ?? dists[0]?.du;
  if (!du) return null;
  if (speeds.some((s) => s.du !== du || s.tu !== speeds[0].tu) || dists.some((d) => d.du !== du)) return null;
  const times = raw.map((l) => l.time).filter((t): t is Time => !!t);
  let tu: TimeUnit;
  // A change of speed says nothing about the trip's time unit on its own.
  const realSpeeds = moves.map((l) => l.speed).filter((s): s is Speed => !!s);
  if (realSpeeds.length > 0) tu = realSpeeds[0].tu;
  else if (moves.some((l) => l.bareSpeed)) tu = 'h';
  else if (times.length > 0 && times.every((t) => t.tu === times[0].tu)) tu = times[0].tu;
  else return null;
  // A speed with no unit ("120 km at 60") is read as km/hr only on a km trip measured in hours.
  if (moves.some((l) => l.bareSpeed) && !(du === 'km' && tu === 'h')) return null;
  const units: JourneyUnits = { dist: du, time: tu, speed: `${du}/${tu === 'h' ? 'hr' : tu}` };

  const legs: TripLeg[] = raw.map((l) => ({
    kind: l.kind,
    dist: l.kind === 'stop' ? R.ZERO : l.dist ? l.dist.v : null,
    time: l.time ? inUnit(l.time, tu) : null,
    speed: l.speed ? l.speed.v : l.bareSpeed,
    distFrom: l.kind === 'stop' ? 'given' : l.dist ? 'given' : l.distFrom,
    timeGiven: !!l.time,
    speedGiven: !!(l.speed || l.bareSpeed) && !l.sampled,
    givenMinutes: l.time && tu === 'h' && l.time.minutes && !(l.time.tu === 'h' && l.time.v.d === 1) ? l.time.minutes : undefined,
    excluded: l.kind === 'stop' && l.excluded ? true : undefined,
    ...(l.delta ? { speedDelta: R.mul(l.delta.v, R.q(l.delta.sign)) } : {}),
  }));
  // A change of speed needs a trip measured in the change's own time unit, and a leg before it that moves.
  for (let i = 0; i < raw.length; i++) {
    const d = raw[i].delta;
    if (!d) continue;
    if (d.tu !== tu || i === 0 || raw[i - 1].kind !== 'move') return null;
  }
  if (legs.some((l) => l.kind === 'stop' && (!l.time || R.sign(l.time) <= 0))) return null;

  // Halves and one-way distances need the one-way distance.
  for (const l of legs) {
    if (l.distFrom === 'half') {
      if (!base || legs.filter((x) => x.distFrom === 'half').length !== 2) return null;
      l.dist = R.div(base.v, R.q(2));
    }
    if (l.distFrom === 'base') {
      if (!base) return null;
      l.dist = base.v;
    }
  }
  if (base && !legs.some((l) => l.distFrom === 'half' || l.distFrom === 'base') && !legs.some((l) => l.dist && R.eq(l.dist, base.v))) {
    // A one-way distance the legs never use: not a story this board reads.
    return null;
  }

  // Fill in each leg from the two things known; "back the same way" copies the leg before.
  for (let pass = 0; pass < 4; pass++) {
    legs.forEach((l, i) => {
      if (l.kind !== 'move') return;
      if (!l.dist && l.distFrom === 'previous') {
        const prev = [...legs.slice(0, i)].reverse().find((x) => x.kind === 'move');
        if (prev?.dist) l.dist = prev.dist;
      }
      if (l.speedDelta && !l.speed) {
        // The leg before's speed (given, or its distance over its time), changed by the story's amount.
        const prev = legs[i - 1];
        const ps = prev.speed ?? (prev.dist && prev.time ? R.div(prev.dist, prev.time) : null);
        if (ps) {
          const v = R.add(ps, l.speedDelta);
          if (R.sign(v) <= 0) return;
          l.speed = v;
        }
      }
      if (!l.dist && l.speed && l.time) {
        l.dist = R.mul(l.speed, l.time);
        l.distFrom = 'computed';
      }
      if (!l.time && l.dist && l.speed) l.time = R.div(l.dist, l.speed);
    });
    const rest = legs.filter((l) => l.distFrom === 'rest');
    if (rest.length > 1) return null;
    if (rest.length === 1 && !rest[0].dist) {
      if (!total) return null;
      const others = legs.filter((l) => l.kind === 'move' && l.distFrom !== 'rest');
      if (others.every((l) => l.dist)) {
        const r = others.reduce((s, l) => R.sub(s, l.dist as Q), total.v);
        if (R.sign(r) <= 0) return null;
        rest[0].dist = r;
      }
    }
  }
  for (const l of legs) {
    if (l.kind !== 'move') continue;
    if (!l.dist || !l.time || R.sign(l.dist) <= 0 || R.sign(l.time) <= 0) {
      // A single leg may leave its speed to be worked out (d and t given).
      if (!(l.dist && l.time)) return null;
    }
    if (l.speed && l.dist && l.time && !R.eq(R.mul(l.speed, l.time), l.dist)) return null;
    if (l.distFrom === 'previous' && l.speed && R.eq(l.dist as Q, R.ZERO)) return null;
    if (l.speedDelta && !l.speed) return null;
  }
  // The story's total must be what the legs cover.
  const sum = legs.reduce((s, l) => R.add(s, l.dist as Q), R.ZERO);
  if (total && !R.eq(sum, total.v)) return null;
  return { units, legs, total: total ? total.v : null, base: base ? base.v : null, asks };
}
