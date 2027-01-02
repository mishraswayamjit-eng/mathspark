/**
 * Builds a journey scene from a trip (src/lib/living/journey/story.ts) and what the
 * question asks. Every value comes from exact arithmetic on the trip; every sum the
 * ladder writes is worked out here and checked again by checks.ts. Returns null when
 * something cannot be written tidily (a value with no short decimal or small fraction).
 * Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { distText, evalExpr, num, operand, speedText, timeText, totalTimeText } from './arith';
import type { Trip } from './story';
import { journeyLayout } from './board';
import { convSteps, midText, midUnit, speedUnitText, type ConvStep } from './convert';
import type { JourneyFrame, JourneyLeg, JourneyScene, JourneyStage, JourneyUnits, JourneyWrite, TimeUnit } from './types';

export type Target =
  | { kind: 'total-time' }
  | { kind: 'total-dist' }
  | { kind: 'avg' }
  | { kind: 'leg-time'; leg: number }
  | { kind: 'leg-dist'; leg: number }
  | { kind: 'leg-speed'; leg: number }
  | { kind: 'piece'; leg: number };

export interface BuildInput {
  id: string;
  trip: Trip;
  target: Target;
  /** Numbers the child has heard or seen before the scene. */
  givens: number[];
  /** Add the clock strip in minutes (the question asks for minutes). */
  minutes: boolean;
}

/** The longest ladder line a phone shows on one row. */
export const MAX_LEDGER_CHARS = 38;

const DIST_WORDS: Record<string, string> = { km: 'kilometres', m: 'metres', cm: 'centimetres', miles: 'miles' };
const UNIT_ONE: Record<TimeUnit, string> = { h: 'hour', min: 'minute', s: 'second' };
const PER: Record<TimeUnit, string> = { h: 'an hour', min: 'a minute', s: 'a second' };

/** Board text read aloud: "1.5 h" → "1.5 hours", "60 km/hr" → "60 kilometres an hour". */
export function spoken(text: string, units: JourneyUnits): string {
  return text
    .replace(new RegExp(`\\b${units.speed.replace('/', '\\/')}\\b`), `${DIST_WORDS[units.dist]} ${PER[units.time]}`)
    // Any other speed ("36 km/hr" on a board in metres and seconds).
    .replace(/\b(km|m|cm|miles)\/(hr|h|min|s)\b/g, (_, d: string, t: string) => `${DIST_WORDS[d]} ${PER[t === 'hr' ? 'h' : (t as TimeUnit)]}`)
    .replace(/\b1 h\b/g, '1 hour')
    .replace(/(\d) h\b/g, '$1 hours')
    .replace(/\b1 min\b/g, '1 minute')
    .replace(/(\d) min\b/g, '$1 minutes')
    .replace(/\b1 s\b/g, '1 second')
    .replace(/(\d) s\b/g, '$1 seconds')
    .replace(/(^|[^\d.])1 (km|cm|m)\b/g, (_, pre: string, u: string) => `${pre}1 ${u === 'km' ? 'kilometre' : u === 'cm' ? 'centimetre' : 'metre'}`)
    .replace(/(\d) km\b/g, '$1 kilometres')
    .replace(/(\d) cm\b/g, '$1 centimetres')
    .replace(/(\d) m\b/g, '$1 metres');
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Two choices with the right one first or second (fixed per question, so replays agree).
 * When the other choice happens to work out the same (dividing by 1), it adds instead.
 */
export function choose(id: string, salt: string, right: string, other: string, plus: string): { choices: string[]; answer: number } {
  const r = evalExpr(right);
  const o = evalExpr(other);
  const pick = r && o && R.eq(r, o) ? plus : other;
  return hash(id + salt) % 2 === 0 ? { choices: [right, pick], answer: 0 } : { choices: [pick, right], answer: 1 };
}

const FRACTION_NAMES: Record<string, string> = {
  '1/2': 'one half', '1/3': 'one third', '2/3': 'two thirds', '1/4': 'one quarter', '3/4': 'three quarters',
  '1/5': 'one fifth', '2/5': 'two fifths', '3/5': 'three fifths', '4/5': 'four fifths', '1/6': 'one sixth', '5/6': 'five sixths',
  '4/3': 'four thirds', '5/3': 'five thirds',
};

/** A number as a child hears it: decimals and whole numbers as written, small fractions by name. */
export function heard(v: Q): string | null {
  const t = num(v);
  if (t === null || t.indexOf('/') < 0) return t;
  return FRACTION_NAMES[t] ?? null;
}

export function buildJourney(input: BuildInput): JourneyScene | null {
  const scene = buildOnce(input, true);
  // Pieces whose labels will not sit side by side: draw the leg whole instead.
  if (scene && journeyLayout(scene).problems.some((p) => p.includes('stepped'))) return buildOnce(input, false);
  return scene;
}

function buildOnce(input: BuildInput, allowSteps: boolean): JourneyScene | null {
  const { id, trip, givens } = input;
  const u = trip.units;
  const dw = DIST_WORDS[u.dist];
  const per = PER[u.time];
  const one = UNIT_ONE[u.time];
  let tone: 'a' | 'b' = 'b';
  const legs: JourneyLeg[] = trip.legs.map((l, i) => {
    if (l.kind === 'stop') {
      const stop: JourneyLeg = { id: `L${i + 1}`, kind: 'stop', dist: R.ZERO, time: l.time as Q, speed: null, tone: 'taken' };
      if (l.excluded) stop.excluded = true;
      return stop;
    }
    tone = tone === 'a' ? 'b' : 'a';
    const d = l.dist as Q;
    const t = l.time as Q;
    return { id: `L${i + 1}`, kind: 'move', dist: d, time: t, speed: R.div(d, t), tone };
  });
  const moves = legs.filter((l) => l.kind === 'move');
  const single = legs.length === 1;
  let target = input.target;
  if (single && target.kind === 'total-time') target = { kind: 'leg-time', leg: 0 };
  if (single && target.kind === 'total-dist') target = { kind: 'leg-dist', leg: 0 };
  if (single && target.kind === 'avg') target = { kind: 'leg-speed', leg: 0 };
  if (!single && target.kind === 'piece') return null;

  // A single steady leg of 2 to 8 whole time units is drawn as equal pieces, one per unit.
  const L0 = legs[0];
  const conv = trip.conv;
  if (conv && !single) return null;
  if (allowSteps && !conv && single && L0.time.d === 1 && L0.time.n >= 2 && L0.time.n <= 8) L0.steps = L0.time.n;
  if (target.kind === 'piece' && !L0.steps) return null;

  // What each leg has to work out, from what the story gives.
  const tl = trip.legs;
  const computes = legs.map((l, i): 'time' | 'dist' | 'speed' | null => {
    if (l.kind !== 'move') return null;
    if (!tl[i].timeGiven) return 'time';
    if (tl[i].distFrom === 'computed') return 'dist';
    const wantSpeed = (target.kind === 'leg-speed' || target.kind === 'piece') && target.leg === i;
    // The next leg's speed is this one's changed ("back 18 km/hr slower"): this one's speed first.
    const changedNext = tl[i + 1]?.speedDelta !== undefined;
    return (wantSpeed || changedNext) && !tl[i].speedGiven ? 'speed' : null;
  });
  // A stop the question leaves out is not part of the time (only in an average).
  const counted = legs.filter((l) => !l.excluded);
  const excluded = legs.filter((l) => l.excluded);
  if (excluded.length > 0 && target.kind !== 'avg') return null;
  const T = counted.reduce((s, l) => R.add(s, l.time), R.ZERO);
  const D = legs.reduce((s, l) => R.add(s, l.dist), R.ZERO);
  const avg = R.div(D, T);

  const dT = (v: Q) => distText(v, u);
  const tT = (v: Q) => timeText(v, u);
  const sT = (v: Q) => speedText(v, u);
  const say = (text: string) => spoken(text, u);
  const n = (v: Q) => num(v);
  const fail = (...xs: Array<string | null>) => xs.some((x) => x === null);

  // Every leg value and total must be writable.
  for (const l of legs) {
    if (fail(tT(l.time))) return null;
    if (l.kind === 'move' && fail(dT(l.dist), n(l.time), l.speed && sT(l.speed))) return null;
  }
  if (!single && fail(dT(D), totalTimeText(T, u))) return null;
  if (target.kind === 'avg' && fail(sT(avg), n(T))) return null;

  const frames: JourneyFrame[] = [];
  let asks = 0;

  // A change per hour into per second: the hour it is followed for is 3600 seconds.
  const hourInSeconds = !!(trip.pure && conv && u.time === 's');
  if (hourInSeconds && !R.eq(L0.time, R.q(3600))) return null;

  // ── The road and clock appear ──────────────────────────────────────────────
  const show: JourneyWrite[] = [];
  legs.forEach((l, i) => {
    if (l.kind === 'stop') {
      show.push({ at: `time:${l.id}`, value: l.time, text: tT(l.time) as string });
      return;
    }
    const known = tl[i].distFrom === 'given' || tl[i].distFrom === 'base';
    show.push(known ? { at: `dist:${l.id}`, value: l.dist, text: dT(l.dist) as string } : { at: `dist:${l.id}`, value: null, text: '?' });
    if (tl[i].speedGiven) show.push({ at: `speed:${l.id}`, value: l.speed, text: sT(l.speed as Q) as string });
    else if (computes[i] === 'speed' || conv || trip.sample) show.push({ at: `speed:${l.id}`, value: null, text: '?' });
    // An hour followed in seconds is worked out on the ladder first (60 × 60 = 3600).
    show.push(tl[i].timeGiven && !hourInSeconds && !trip.sample?.hours ? { at: `time:${l.id}`, value: l.time, text: tT(l.time) as string } : { at: `time:${l.id}`, value: null, text: '?' });
  });
  if (!single) {
    if (trip.total) show.push({ at: 'total:dist', value: D, text: dT(D) as string });
    else if (target.kind === 'total-dist' || target.kind === 'avg') show.push({ at: 'total:dist', value: null, text: '?' });
    if (target.kind === 'total-time' || target.kind === 'avg') show.push({ at: 'total:time', value: null, text: '?' });
    if (target.kind === 'avg') show.push({ at: 'avg', value: null, text: '?' });
  }
  let showSay = single
    ? 'Here is the trip on a strip drawn to scale, with a clock strip under it for the time.'
    : 'Here is the whole trip on one strip, drawn to scale. Each colour is one part, and the clock strip under it shows the time.';
  let steps: ConvStep[] | null = null;
  if (conv) {
    steps = convSteps(conv.from, conv.unit, { dist: u.dist, time: u.time });
    if (!steps || num(conv.from) === null) return null;
    show.push({ at: 'conv:from', value: conv.from, text: `${num(conv.from)} ${speedUnitText(conv.unit)}` });
    if (steps.length === 2) show.push({ at: 'conv:mid', value: null, text: '?' });
    showSay = trip.cross
      ? say(`To cross the ${trip.cross.what}, the front of the train goes from one end of it to the other, and then the back of the train must clear it too.${trip.cross.find ? ' First, how far does the train move?' : ''}`)
      : trip.train
      ? tl[0].distFrom === 'given'
        ? say(`The front of the train is at the ${trip.train.past}. To pass it, the back of the train must travel the train's whole length, ${dT(trip.train.length)}.`)
        : say(`The front of the train is at the ${trip.train.past}. To pass it, the back of the train must travel the train's whole length: that is how far it goes in ${tT(L0.time)}.`)
      : trip.pure
        ? u.time === 'h'
          ? say(`${cap(spoken(u.speed, u))} means how far it goes in one hour. So let us follow it for one whole hour.`)
          : say(`${cap(spoken(speedUnitText(conv.unit), u))} means how far it goes in one hour. So let us follow it for one whole hour, and then share that out over its seconds.`)
        : `${showSay} The speed is in different units, so we change it first.`;
  }
  frames.push({ show: true, write: show, say: showSay });

  // ── A speed in other units is changed into the trip's own, in two exact steps ──
  if (conv && steps) {
    const from = conv.unit;
    const mid = midUnit(from, { dist: u.dist, time: u.time });
    const fromText = `${num(conv.from)} ${speedUnitText(from)}`;
    const DIST_ONE: Record<string, string> = { km: 'kilometre', m: 'metre', cm: 'centimetre' };
    const TIME_ONE: Record<string, string> = { h: 'hour', min: 'minute', s: 'second' };
    let prev = conv.from;
    if (trip.cross && !trip.cross.find) {
      const c = trip.cross;
      if (!R.eq(R.add(c.length, c.other), L0.dist)) return null;
      frames.push({
        ledger: `${n(c.length)} + ${n(c.other)} = ${n(L0.dist)}`,
        write: [{ at: `dist:${L0.id}`, value: L0.dist, text: dT(L0.dist) as string }],
        say: say(`So the train moves its own ${dT(c.length)} and the ${c.what}'s ${dT(c.other)}: ${dT(L0.dist)} in all.`),
      });
    }
    if (hourInSeconds) {
      frames.push({
        ledger: '60 × 60 = 3600',
        write: [{ at: `time:${L0.id}`, value: L0.time, text: tT(L0.time) as string }],
        say: 'One hour is 60 minutes, and each minute is 60 seconds: 60 times 60 is 3600 seconds.',
      });
    }
    for (let k = 0; k < steps.length; k++) {
      const st = steps[k];
      const last = k === steps.length - 1;
      const writes: JourneyWrite[] = last
        ? [{ at: `speed:${L0.id}`, value: L0.speed, text: sT(L0.speed as Q) as string }]
        : [{ at: 'conv:mid', value: st.value, text: midText(st.value, mid) as string }];
      if (!last && writes[0].text === null) return null;
      // Followed for one hour in seconds: the halfway value is the hour's road, in the trip's own unit.
      if (hourInSeconds && !last && st.kind === 'dist') {
        if (!R.eq(st.value, L0.dist)) return null;
        writes.push({ at: `dist:${L0.id}`, value: L0.dist, text: dT(L0.dist) as string });
      }
      // The bigger unit is the halfway unit's time, or the distance unit being left (or reached).
      const big = st.kind === 'dist' ? (st.op === '×' ? from.dist : u.dist) : mid.time;
      const small = st.kind === 'dist' ? mid.dist : st.op === '×' ? from.time : u.time;
      const fact = st.kind === 'dist'
        ? `1 ${DIST_ONE[big]} is ${st.ratio.n} ${DIST_WORDS[small]}`
        : `1 ${TIME_ONE[big]} is ${st.ratio.n} ${TIME_ONE[small]}s`;
      const nowText = last ? (sT(L0.speed as Q) as string) : (midText(st.value, mid) as string);
      let line: string;
      if (st.kind === 'dist' && st.op === '×') line = `${fact}, so ${k === 0 ? fromText : 'that'} is ${nowText}.`;
      else if (st.kind === 'time' && st.op === '×') line = `${fact}, so in 1 ${TIME_ONE[mid.time]} it goes ${n(prev)} times ${st.ratio.n}, which is ${nowText}.`;
      else if (st.kind === 'time') line = `${fact}, so in each ${TIME_ONE[u.time]} it goes ${n(prev)} divided by ${st.ratio.n}: ${nowText}.`;
      else line = `${st.ratio.n} ${DIST_WORDS[mid.dist]} make 1 ${DIST_ONE[u.dist]}, so ${n(prev)} ${DIST_WORDS[mid.dist]} in 1 ${TIME_ONE[mid.time]} is ${nowText}.`;
      const f: JourneyFrame = { ledger: st.line, write: writes, say: say(line.replace(/ in 1 (h|min|s)\b/g, (_, t: string) => ` in 1 ${TIME_ONE[t]}`)) };
      if (last && asks < 1) {
        const lhs = st.line.split(' = ')[0];
        const other = lhs.replace(st.op, st.op === '×' ? '÷' : '×');
        f.ask = {
          prompt: st.kind === 'time' && st.op === '÷' ? `How far in one ${TIME_ONE[u.time]}?` : st.kind === 'dist' && st.op === '÷' ? `How many ${DIST_WORDS[u.dist]} is that?` : `How far in one ${TIME_ONE[mid.time]}?`,
          ...choose(id, 'u', lhs, other, ''),
          ifNot: st.op === '÷'
            ? `Not quite. ${cap(fact)}, so the number gets smaller: we divide.`
            : `Not quite. ${cap(fact)}, so the number gets bigger: we multiply.`,
        };
        asks++;
      }
      if (last && trip.pure) {
        // Followed for one hour: the road is the distance in that hour.
        if (!hourInSeconds) writes.push({ at: `dist:${L0.id}`, value: L0.dist, text: dT(L0.dist) as string });
        f.drive = [L0.id];
        if (target.kind === 'leg-speed') f.ring = `speed:${L0.id}`;
        // "How far in one hour?": the hour's road is the distance asked for.
        else if (target.kind === 'leg-dist' && u.time === 'h' && R.eq(L0.time, R.ONE)) f.ring = `dist:${L0.id}`;
      }
      frames.push(f);
      prev = st.value;
    }
  }

  // ── Halves of the way ──────────────────────────────────────────────────────
  const halves = legs.filter((_, i) => tl[i].distFrom === 'half');
  if (halves.length === 2 && trip.base) {
    const h = halves[0].dist;
    frames.push({
      ledger: `${n(trip.base)} ÷ 2 = ${n(h)}`,
      write: halves.map((l) => ({ at: `dist:${l.id}`, value: h, text: dT(h) as string })),
      say: say(`Half the way each: ${dT(trip.base)} splits into two equal halves of ${dT(h)}.`),
    });
  }

  // ── A stepped leg is cut into its equal pieces ─────────────────────────────
  if (L0.steps) {
    const piece = R.div(L0.dist, R.q(L0.steps));
    const known = tl[0].speedGiven;
    frames.push({
      cut: L0.id,
      write: [{ at: `piece:${L0.id}`, value: known ? piece : null, text: known ? (dT(piece) as string) : '?' }],
      say: known
        ? say(`The speed stays the same, so every ${one} covers the same ${dT(piece)}.`)
        : `The speed stays the same, so every ${one} covers the same distance.`,
    });
  }

  // ── Each part of the trip, in order ────────────────────────────────────────
  let lastComputed = -1;
  let firstMove = true;
  legs.forEach((l, i) => {
    if (trip.pure) return;
    if (l.kind === 'stop') {
      frames.push({
        drive: [l.id],
        say: l.excluded
          ? say(`Then a stop of ${tT(l.time)}. The question leaves this time out, so our clock strip skips it.`)
          : say(`Then a stop of ${tT(l.time)}. We stay still, but the clock keeps running.`),
      });
      return;
    }
    const ord = single ? 'the trip' : i === legs.length - 1 ? 'the last part' : firstMove ? 'the first part' : 'the next part';
    firstMove = false;
    const writes: JourneyWrite[] = [];
    if (tl[i].distFrom === 'rest' && trip.total) {
      const others = legs.filter((x, j) => x.kind === 'move' && j !== i);
      frames.push({
        ledger: `${n(trip.total)} − ${others.map((x) => n(x.dist)).join(' − ')} = ${n(l.dist)}`,
        write: [{ at: `dist:${l.id}`, value: l.dist, text: dT(l.dist) as string }],
        say: say(`${cap(ord)} is the road that is left of the ${dT(trip.total)}.`),
      });
    }
    const sample = trip.sample;
    if (sample && single) {
      // The same speed as the story's sample: its distance shared out over its time.
      const s = l.speed as Q;
      if (!R.eq(R.div(sample.dist, sample.time), s) || fail(dT(sample.dist), tT(sample.time))) return;
      const f: JourneyFrame = {
        ledger: `${n(sample.dist)} ÷ ${operand(sample.time, true)} = ${n(s)}`,
        write: [{ at: `speed:${l.id}`, value: s, text: sT(s) as string }],
        say: say(`It goes ${dT(sample.dist)} in ${tT(sample.time)}, and the speed stays the same. So in each ${one} it goes ${n(sample.dist)} divided by ${n(sample.time)}: ${sT(s)}.`),
      };
      if (asks < 1) {
        f.ask = {
          prompt: `How far in one ${one}?`,
          ...choose(id, 's', `${n(sample.dist)} ÷ ${operand(sample.time, true)}`, `${n(sample.dist)} × ${operand(sample.time, false)}`, `${n(sample.dist)} + ${n(sample.time)}`),
          ifNot: `Not quite. The ${dT(sample.dist)} is shared out equally over the ${one}s, so we divide.`,
        };
        asks++;
      }
      frames.push(f);
      if (sample.hours) {
        // The question's hours, in the trip's minutes.
        if (u.time !== 'min' || !R.eq(R.mul(sample.hours, R.q(60)), l.time)) return;
        const h = sample.hours;
        frames.push({
          ledger: `${n(h)} × 60 = ${n(l.time)}`,
          write: [{ at: `time:${l.id}`, value: l.time, text: tT(l.time) as string }],
          say: R.isOne(h) ? 'One hour is 60 minutes.' : `Each hour is 60 minutes, so ${n(h)} hours is ${n(h)} times 60: ${n(l.time)} minutes.`,
        });
      }
    }
    const delta = tl[i].speedDelta;
    if (delta) {
      // The changed speed, from the speed just worked out and the story's change.
      const prev = legs[i - 1];
      if (!prev?.speed || !R.eq(R.add(prev.speed, delta), l.speed as Q)) return;
      const by = R.abs(delta);
      const slower = R.sign(delta) < 0;
      frames.push({
        ledger: `${n(prev.speed)} ${slower ? '−' : '+'} ${n(by)} = ${n(l.speed as Q)}`,
        write: [{ at: `speed:${l.id}`, value: l.speed, text: sT(l.speed as Q) as string }],
        // A changed speed is read only on a leg back along the same road (story.ts).
        say: say(`The way back is ${sT(by)} ${slower ? 'slower' : 'faster'}: ${n(prev.speed)} ${slower ? 'minus' : 'plus'} ${n(by)} is ${sT(l.speed as Q)}.`),
      });
    }
    if (tl[i].distFrom === 'previous') writes.push({ at: `dist:${l.id}`, value: l.dist, text: dT(l.dist) as string });
    const c = computes[i];
    const s = l.speed as Q;
    const f: JourneyFrame = { drive: [l.id], say: '' };
    const ringIf = (slot: string, kind: Target['kind']) => {
      if (target.kind === kind && 'leg' in target && target.leg === i) f.ring = slot;
    };
    if (c === 'time') {
      f.ledger = `${n(l.dist)} ÷ ${operand(s, true)} = ${n(l.time)}`;
      writes.push({ at: `time:${l.id}`, value: l.time, text: tT(l.time) as string });
      f.say = l.steps
        ? say(`Count the ${one}s: ${n(l.dist)} divided by ${n(s)} is ${n(l.time)}, so it takes ${tT(l.time)}.`)
        : say(`Time is distance divided by speed: ${dT(l.dist)} at ${sT(s)} takes ${tT(l.time)}.`);
      if (asks < 1) {
        f.ask = {
          prompt: `How long does ${ord} take?`,
          ...choose(id, 't', `${n(l.dist)} ÷ ${operand(s, true)}`, `${n(l.dist)} × ${operand(s, false)}`, `${n(l.dist)} + ${n(s)}`),
          ifNot: 'Not quite. Time is distance divided by speed, so we divide.',
        };
        asks++;
      }
      ringIf(`time:${l.id}`, 'leg-time');
    } else if (c === 'dist') {
      f.ledger = `${n(s)} × ${operand(l.time, false)} = ${n(l.dist)}`;
      writes.push({ at: `dist:${l.id}`, value: l.dist, text: dT(l.dist) as string });
      const mins = tl[i].givenMinutes;
      f.say = l.steps
        ? say(`${n(l.time)} ${one}s of ${dT(s)} each: ${n(s)} times ${n(l.time)} is ${dT(l.dist)}.`)
        : mins && l.time.d !== 1
          ? say(`${n(mins)} minutes is ${heard(l.time) ?? n(l.time)} of an hour. Distance is speed times time: ${heard(l.time) ?? n(l.time)} of ${n(s)} is ${dT(l.dist)}.`)
          : say(`Distance is speed times time: ${sT(s)} for ${tT(l.time)} covers ${dT(l.dist)}.${trip.train ? ` So the train is ${dT(l.dist)} long.` : ''}`);
      if (asks < 1) {
        const other = mins && l.time.d !== 1 ? `${n(s)} × ${n(mins)}` : `${n(s)} ÷ ${operand(l.time, true)}`;
        f.ask = {
          prompt: `How far does ${ord} go?`,
          ...choose(id, 'd', `${n(s)} × ${operand(l.time, false)}`, other, `${n(s)} + ${n(l.time)}`),
          ifNot: mins && l.time.d !== 1
            ? 'Not quite. The speed is for a whole hour, so we use the time in hours, not minutes.'
            : 'Not quite. Distance is speed times time, so we multiply.',
        };
        asks++;
      }
      ringIf(`dist:${l.id}`, 'leg-dist');
    } else if (c === 'speed') {
      f.ledger = `${n(l.dist)} ÷ ${operand(l.time, true)} = ${n(s)}`;
      writes.push({ at: `speed:${l.id}`, value: s, text: sT(s) as string });
      if (l.steps) writes.push({ at: `piece:${l.id}`, value: s, text: dT(s) as string });
      f.say = say(`Speed is the distance in one ${one}: ${n(l.dist)} divided by ${n(l.time)} is ${sT(s)}.`);
      if (asks < 1) {
        f.ask = {
          prompt: `How far in one ${one}?`,
          ...choose(id, 's', `${n(l.dist)} ÷ ${operand(l.time, true)}`, `${n(l.dist)} × ${operand(l.time, false)}`, `${n(l.dist)} + ${n(l.time)}`),
          ifNot: `Not quite. The distance is shared out equally over the ${one}s, so we divide.`,
        };
        asks++;
      }
      if (target.kind === 'piece' && target.leg === i) f.ring = `piece:${l.id}`;
      else ringIf(`speed:${l.id}`, 'leg-speed');
    } else {
      f.say = say(`${cap(ord)}: ${dT(l.dist)} in ${tT(l.time)}.`);
    }
    if (c) lastComputed = i;
    if (writes.length > 0) f.write = writes;
    frames.push(f);
  });

  // A leg target must be worked out by its own leg's move.
  if ('leg' in target && !frames.some((f) => f.ring)) return null;

  // ── Totals ─────────────────────────────────────────────────────────────────
  if (!single) {
    if ((target.kind === 'total-dist' || target.kind === 'avg') && !trip.total) {
      const line = `${moves.map((l) => n(l.dist)).join(' + ')} = ${n(D)}`;
      frames.push({
        ledger: line,
        write: [{ at: 'total:dist', value: D, text: dT(D) as string }],
        ring: target.kind === 'total-dist' ? 'total:dist' : undefined,
        say: say(target.kind === 'total-dist' ? `Add up the road: ${dT(D)} in all.` : `Add up the road: ${dT(D)} in all.`),
      });
    }
    if (target.kind === 'total-time' || target.kind === 'avg') {
      const hoursOk = legs.every((l) => (n(l.time) ?? '/').indexOf('/') < 0) && n(T) !== null && (n(T) as string).indexOf('/') < 0;
      const minsOk = u.time === 'h' && legs.every((l) => R.decimalText(R.mul(l.time, R.q(60)), 1) !== null);
      const inMinutes = (input.minutes || !hoursOk) && minsOk;
      if (!inMinutes && !hoursOk) return null;
      const form = (v: Q) => (inMinutes ? n(R.mul(v, R.q(60))) : n(v));
      const line = `${counted.map((l) => form(l.time)).join(' + ')} = ${form(T)}`;
      if (line.length > MAX_LEDGER_CHARS) return null;
      const stops = counted.some((l) => l.kind === 'stop') ? ', stops and all' : '';
      const h = heard(T);
      const inHours = (totalTimeText(T, u) !== timeText(T, u) || inMinutes) && h !== null && !R.eq(T, R.ONE)
        ? `, that is ${h}${/[a-z]/.test(h) ? ' of an hour' : ' hours'}` : '';
      const f: JourneyFrame = {
        ledger: line,
        write: [{ at: 'total:time', value: T, text: totalTimeText(T, u) as string }],
        ring: target.kind === 'total-time' ? 'total:time' : undefined,
        say: say(target.kind === 'total-time'
          ? `Add up the clock strip${stops}: the whole trip takes ${totalTimeText(T, u)}.`
          : excluded.length > 0
            ? `Add up only the time we are moving, leaving the stop out: ${totalTimeText(T, u)} in all${inHours}.`
            : `Add up the clock strip${stops}: ${totalTimeText(T, u)} in all${inHours}.`),
      };
      if (excluded.length > 0 && asks < 2) {
        // The point of the question: the stop is not added in.
        const all = `${legs.map((l) => form(l.time)).join(' + ')}`;
        f.ask = {
          prompt: 'Which times do we add up?',
          ...choose(id, 'x', line.split(' = ')[0], all, ''),
          ifNot: 'Not quite. The question leaves the stop out, so we add only the times we are moving.',
        };
        asks++;
      }
      frames.push(f);
    }
    if (target.kind === 'avg') {
      const f: JourneyFrame = {
        ledger: `${n(D)} ÷ ${operand(T, true)} = ${n(avg)}`,
        write: [{ at: 'avg', value: avg, text: sT(avg) as string }],
        ring: 'avg',
        say: say(trip.twin
          ? `Average speed is the whole distance divided by the whole time: ${sT(avg)}. ${cap(trip.twin.name)} covers the same ${dT(D)} in the same time at one steady speed, so that is ${trip.twin.name}'s speed.`
          : `Average speed is the whole distance divided by the whole time: ${sT(avg)}.`),
      };
      const speeds = moves.map((l) => l.speed as Q);
      const naive = R.div(speeds.reduce((s, v) => R.add(s, v), R.ZERO), R.q(speeds.length));
      if (asks < 2 && speeds.length >= 2 && !R.eq(naive, avg) && speeds.every((v) => n(v) !== null)) {
        f.ask = {
          prompt: 'How do we find the average speed?',
          ...choose(id, 'a', `${n(D)} ÷ ${operand(T, true)}`, `(${speeds.map((v) => n(v)).join(' + ')}) ÷ ${speeds.length}`, ''),
          ifNot: 'Not quite. The parts take different times, so we divide the whole distance by the whole time.',
        };
        asks++;
      }
      frames.push(f);
    }
  }

  // ── The check: the trip runs again, and one sum comes back ─────────────────
  const inverse = (i: number): { line: string; say: string } | null => {
    const l = legs[i];
    const s = l.speed as Q;
    if (computes[i] === 'time' || computes[i] === 'speed') {
      return {
        line: `${n(s)} × ${operand(l.time, false)} = ${n(l.dist)}`,
        say: say(`Let us run it again to check: ${sT(s)} for ${tT(l.time)} gives back ${dT(l.dist)}.`),
      };
    }
    if (computes[i] === 'dist') {
      return {
        line: `${n(l.dist)} ÷ ${operand(s, true)} = ${n(l.time)}`,
        say: say(`Let us run it again to check: ${dT(l.dist)} at ${sT(s)} takes ${tT(l.time)}, just as the story says.`),
      };
    }
    return null;
  };
  let check: { line: string; say: string } | null = null;
  if (trip.pure && conv && steps) {
    // Change it back: the inverse steps, in one line.
    const back = [...steps].reverse().map((st) => `${st.op === '×' ? '÷' : '×'} ${st.ratio.n}`).join(' ');
    check = {
      line: `${n(L0.speed as Q)} ${back} = ${n(conv.from)}`,
      say: say(`Let us check by changing it back: that gives the ${num(conv.from)} ${speedUnitText(conv.unit)} we started with.`),
    };
  } else if (target.kind === 'avg') {
    check = {
      line: `${n(avg)} × ${operand(T, false)} = ${n(D)}`,
      say: say(`Let us run the trip again to check: ${sT(avg)} for the whole ${excluded.length > 0 ? 'moving ' : ''}time gives back the whole ${dT(D)}.`),
    };
  } else if (target.kind === 'total-time' && trip.total) {
    const line = `${moves.map((l) => `${n(l.speed as Q)} × ${operand(l.time, false)}`).join(' + ')} = ${n(D)}`;
    if (line.length <= MAX_LEDGER_CHARS) {
      check = { line, say: say(`Let us run the trip again to check: speed times time on each part adds back up to ${dT(D)}.`) };
    }
  }
  if (!check) {
    const at = 'leg' in target ? target.leg : lastComputed;
    check = at >= 0 ? inverse(at) : null;
  }
  if (!check || check.line.length > MAX_LEDGER_CHARS) return null;
  if (frames.some((f) => f.ledger === check?.line)) return null;

  const solve: JourneyStage = { kind: 'solve', frames };
  const checkStage: JourneyStage = { kind: 'check', frames: [{ replay: true, ledger: check.line, tick: true, say: check.say }] };
  const answer = answerOf(target, legs, T, D, avg);
  if (!answer) return null;
  const scene: JourneyScene = {
    board: 'journey',
    id,
    title: trip.cross ? `A train crosses a ${trip.cross.what}` : trip.train ? `A train passes a ${trip.train.past}` : trip.pure ? 'Follow it for one hour' : trip.sample ? (R.cmp(trip.sample.time, L0.time) < 0 ? 'The same speed for longer' : 'The same speed') : single ? 'One steady trip' : `A trip in ${moves.length} parts`,
    units: u,
    legs,
    ...(conv ? { convert: { from: conv.from, unit: conv.unit, ...(trip.pure ? { pure: true } : {}) } } : {}),
    ...(trip.train ? { train: trip.train } : {}),
    ...(trip.cross ? { cross: trip.cross } : {}),
    ...(trip.sample ? { sample: trip.sample } : {}),
    ...(trip.twin ? { twin: trip.twin } : {}),
    givens,
    answer,
    lines: [solve, checkStage],
  };
  // A given speed too long for its leg is left off the road (the story above shows it).
  const fit = journeyLayout(scene).speedFit;
  for (const f of frames) {
    if (!f.write) continue;
    f.write = f.write.filter((w) => !(w.at.startsWith('speed:') && fit.get(w.at) === 'none' && w.at !== answer.at && w.value && givens.includes(R.toNumber(w.value))));
    if (f.write.length === 0) delete f.write;
  }
  return scene;
}

function answerOf(target: Target, legs: JourneyLeg[], T: Q, D: Q, avg: Q): { at: string; value: Q } | null {
  switch (target.kind) {
    case 'total-time': return { at: 'total:time', value: T };
    case 'total-dist': return { at: 'total:dist', value: D };
    case 'avg': return { at: 'avg', value: avg };
    case 'leg-time': return { at: `time:${legs[target.leg].id}`, value: legs[target.leg].time };
    case 'leg-dist': return { at: `dist:${legs[target.leg].id}`, value: legs[target.leg].dist };
    case 'leg-speed': return legs[target.leg].speed ? { at: `speed:${legs[target.leg].id}`, value: legs[target.leg].speed as Q } : null;
    case 'piece': {
      const l = legs[target.leg];
      return l.steps ? { at: `piece:${l.id}`, value: R.div(l.dist, R.q(l.steps)) } : null;
    }
  }
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Every value a scene computes from the story (for agreeing with the lesson's own lines). */
export function computedValues(scene: JourneyScene): Q[] {
  const out: Q[] = [];
  for (const st of scene.lines) {
    for (const f of st.frames) {
      for (const w of f.write ?? []) if (w.value && f.ledger) out.push(w.value);
    }
  }
  return out;
}

