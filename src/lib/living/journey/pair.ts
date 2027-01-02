/**
 * Two movers on one road (journey board, second round): reading the story, building the
 * scene, where everything sits, and the truth rules. Pure, client-safe.
 *
 * The picture: one road strip with a lane per mover (A indigo on top, B teal below), both
 * to one scale, and one shared clock strip under it. Time runs in phases; in a phase each
 * mover runs at one steady speed or stands. A token per lane sits where the time gone puts
 * it, so the gap between the tokens visibly closes by the sum of the speeds (towards each
 * other) or by their difference (catching up).
 *
 * Read narrowly on purpose: "A 3 km/hr. B starts 20 min later at 5 km/hr" (catching up,
 * only when the lesson says they go the same way) and "600 m track: A 5 m/s, B 3 m/s; A back
 * at 4 m/s" (towards each other on a straight track, only when the lesson says so). Round
 * tracks, "who is first", clock times and anything else are refused.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { distText, num, operand, parseNum, speedText, timeText, totalTimeText } from './arith';
import {
  BOARD_W, BRACE_H, CARD_H, CLOCK_H, LABEL_ROW, LEDGER_ROW, MIN_CLOCK_PX, TRACK_W, TRACK_X, ledgerLines,
  place, type PlacedLabel, type Span,
} from './board';
import { choose, heard, spoken } from './build';
import { frameProblems, type Family } from './frames';
import { normalise } from './story';
import type {
  DistUnit, JourneyFrame, JourneyPair, JourneyScene, JourneyUnits, JourneyWrite, MoverId, PairPhase, TimeUnit,
} from './types';

// ── Reading ──────────────────────────────────────────────────────────────────

export interface PairTrip {
  kind: 'towards' | 'chase';
  units: JourneyUnits;
  /** A, then B, as the story writes them. */
  names: [string, string];
  speeds: [Q, Q];
  /** Towards: the track's length. */
  road: Q | null;
  /** Chase: how long A goes alone first, in the base time unit, and in minutes when written so. */
  head: Q | null;
  headMinutes: Q | null;
  /** Towards: A turns at the meeting and runs back to its start at this speed. */
  back: Q | null;
}

const N = '(\\d+(?:\\.\\d+)?)';
const SPEED = `${N} (km|m|cm|miles)/(hr|h|min|s)`;
const TIME = `${N} (h|min|s)`;
const SECONDS: Record<TimeUnit, number> = { h: 3600, min: 60, s: 1 };

function tuOf(t: string): TimeUnit {
  return t === 'hr' || t === 'h' ? 'h' : (t as TimeUnit);
}

/** The name as the story writes it (capitalised), found again in the original text. */
function nameIn(raw: string, lower: string): string | null {
  const m = new RegExp(`\\b(${lower})\\b`, 'i').exec(raw);
  if (!m) return null;
  const n = m[1];
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/**
 * The story lines as two movers, or null. `opening` is what the lesson says before its working:
 * it must say which way they go ("the same way", "towards each other").
 */
export function parsePair(storyLines: string[], opening: string): PairTrip | null {
  const raw = storyLines.join(' ');
  const text = storyLines.map((l) => normalise(l).trim()).join(' ').replace(/\s+/g, ' ').trim();
  const say = opening.toLowerCase();
  if (/\b(round|circular|opposite)\b/.test(text + ' ' + say)) return null;
  let m: RegExpExecArray | null;

  // Catching up: "grandfather 3 km/hr. ravi starts 20 min later at 5 km/hr"
  if ((m = new RegExp(`^([a-z]+) ${SPEED}\\. ([a-z]+) starts ${TIME} later at ${SPEED}\\.?$`).exec(text))) {
    if (!/\bsame (?:way|direction)\b/.test(say)) return null;
    const [, a, va, da, ta, b, h, hu, vb, db, tb] = m;
    if (da !== db || tuOf(ta) !== tuOf(tb) || a === b) return null;
    const tu = tuOf(ta);
    const head = R.div(R.mul(parseNum(h) as Q, R.q(SECONDS[hu as TimeUnit])), R.q(SECONDS[tu]));
    const na = nameIn(raw, a);
    const nb = nameIn(raw, b);
    if (!na || !nb) return null;
    const sa = parseNum(va) as Q;
    const sb = parseNum(vb) as Q;
    if (R.cmp(sb, sa) <= 0) return null;
    return {
      kind: 'chase', units: { dist: da as DistUnit, time: tu, speed: `${da}/${tu === 'h' ? 'hr' : tu}` }, names: [na, nb],
      speeds: [sa, sb], road: null, head, headMinutes: hu === 'min' && tu === 'h' ? (parseNum(h) as Q) : null, back: null,
    };
  }

  // Towards each other: "600 m track: neha 5 m/s, kavitha 3 m/s; neha back at 4 m/s"
  // (Also "425 km apart: car 60 km/hr, bus 40 km/hr, towards each other": two starts that far apart on one road.)
  if ((m = new RegExp(`^${N} (km|m) (?:(?:straight )?track|apart): ([a-z]+) ${SPEED}, ([a-z]+) ${SPEED}(?:; ([a-z]+) back at ${SPEED}|, towards each other)?$`).exec(text))) {
    if (!/\btowards each other\b/.test(say)) return null;
    const [, len, du, a, va, da, ta, b, vb, db, tb, who, vc, dc, tc] = m;
    if (da !== du || db !== du || tuOf(ta) !== tuOf(tb) || a === b) return null;
    if (who && (who !== a || dc !== du || tuOf(tc) !== tuOf(ta))) return null;
    const tu = tuOf(ta);
    const na = nameIn(raw, a);
    const nb = nameIn(raw, b);
    if (!na || !nb) return null;
    return {
      kind: 'towards', units: { dist: du as DistUnit, time: tu, speed: `${du}/${tu === 'h' ? 'hr' : tu}` }, names: [na, nb],
      speeds: [parseNum(va) as Q, parseNum(vb) as Q], road: parseNum(len) as Q, head: null, headMinutes: null,
      back: who ? (parseNum(vc) as Q) : null,
    };
  }
  return null;
}

/** The movers' road and phases, worked out exactly. Null when they never meet on the road. */
export function pairOf(trip: PairTrip): JourneyPair | null {
  const [sa, sb] = trip.speeds;
  if (R.sign(sa) <= 0 || R.sign(sb) <= 0) return null;
  const movers: JourneyPair['movers'] = [{ id: 'A', name: trip.names[0], tone: 'a' }, { id: 'B', name: trip.names[1], tone: 'b' }];
  if (trip.kind === 'chase') {
    const head = trip.head as Q;
    if (R.sign(head) <= 0) return null;
    const gap = R.mul(sa, head);
    const t = R.div(gap, R.sub(sb, sa));
    return {
      kind: 'chase', movers, road: R.mul(sb, t), start: { A: R.ZERO, B: R.ZERO }, meet: 'P2',
      phases: [
        { id: 'P1', time: head, dir: { A: 1, B: 0 }, speed: { A: sa, B: R.ZERO } },
        { id: 'P2', time: t, dir: { A: 1, B: 1 }, speed: { A: sa, B: sb } },
      ],
    };
  }
  const road = trip.road as Q;
  if (R.sign(road) <= 0) return null;
  const t = R.div(road, R.add(sa, sb));
  const phases: PairPhase[] = [{ id: 'P1', time: t, dir: { A: 1, B: -1 }, speed: { A: sa, B: sb } }];
  if (trip.back) {
    if (R.sign(trip.back) <= 0) return null;
    phases.push({ id: 'P2', time: R.div(R.mul(sa, t), trip.back), dir: { A: -1, B: 0 }, speed: { A: trip.back, B: R.ZERO } });
  }
  return { kind: 'towards', movers, road, start: { A: R.ZERO, B: road }, meet: 'P1', phases };
}

/** Where each mover stands after 0, 1, 2, … phases. */
export function positions(pair: JourneyPair): Array<Record<MoverId, Q>> {
  const out: Array<Record<MoverId, Q>> = [{ ...pair.start }];
  for (const p of pair.phases) {
    const last = out[out.length - 1];
    out.push({
      A: R.add(last.A, R.mul(R.q(p.dir.A), R.mul(p.speed.A, p.time))),
      B: R.add(last.B, R.mul(R.q(p.dir.B), R.mul(p.speed.B, p.time))),
    });
  }
  return out;
}

/** How much the gap closes in one time unit during the meeting phase. */
export function closingOf(pair: JourneyPair): Q | null {
  const p = pair.phases.find((x) => x.id === pair.meet);
  if (!p) return null;
  return R.abs(R.sub(R.mul(R.q(p.dir.A), p.speed.A), R.mul(R.q(p.dir.B), p.speed.B)));
}

// ── What each place holds ────────────────────────────────────────────────────

const UNIT_ONE: Record<TimeUnit, string> = { h: 'hour', min: 'minute', s: 'second' };

function pairFamily(slot: string): Family | null {
  if (slot.startsWith('dist:') || slot === 'total:dist') return 'dist';
  if (slot.startsWith('time:') || slot === 'total:time') return 'time';
  if (slot.startsWith('speed:') || slot === 'close') return 'speed';
  return null;
}

export function pairTruth(pair: JourneyPair, slot: string): Q | null {
  if (slot === 'total:dist') return pair.road;
  if (slot === 'total:time') return pair.phases.reduce((s, p) => R.add(s, p.time), R.ZERO);
  if (slot === 'close') return closingOf(pair);
  const parts = slot.split(':');
  const phase = (id: string | undefined) => pair.phases.find((p) => p.id === id);
  if (parts[0] === 'time') return phase(parts[1])?.time ?? null;
  const who = parts[1] as MoverId;
  if (who !== 'A' && who !== 'B') return null;
  if (parts[0] === 'speed') {
    if (parts.length === 2) {
      const first = pair.phases.find((p) => p.dir[who] !== 0);
      return first ? first.speed[who] : null;
    }
    const p = phase(parts[2]);
    return p && p.dir[who] !== 0 ? p.speed[who] : null;
  }
  if (parts[0] === 'dist') {
    const p = phase(parts[2]);
    return p && p.dir[who] !== 0 ? R.mul(p.speed[who], p.time) : null;
  }
  return null;
}

export function closeText(v: Q, u: JourneyUnits): string | null {
  const n = num(v);
  return n === null ? null : `${n} ${u.dist} each ${UNIT_ONE[u.time]}`;
}

export function pairText(slot: string, v: Q, u: JourneyUnits): string | null {
  if (slot === 'total:time') return totalTimeText(v, u);
  if (slot === 'close') return closeText(v, u);
  const f = pairFamily(slot);
  return f === 'dist' ? distText(v, u) : f === 'time' ? timeText(v, u) : f === 'speed' ? speedText(v, u) : null;
}

// ── Building ─────────────────────────────────────────────────────────────────

export type PairTarget = { kind: 'meet-time' } | { kind: 'total-time' } | { kind: 'dist'; mover: MoverId };

const MAX_LEDGER_CHARS = 38;

/** Movers named by what they are (a car, a bus, a truck): said with "the". */
const VEHICLE_NAMES = new Set(['Car', 'Bus', 'Truck', 'Train', 'Van', 'Auto', 'Boat', 'Taxi', 'Cart', 'Scooter', 'Cycle']);

/** "Car starts …, and Bus …" → "The car starts …, and the bus …"; a person's name stays as it is. */
export function withThe(text: string, names: readonly string[]): string {
  let out = text;
  for (const name of names) {
    if (!VEHICLE_NAMES.has(name)) continue;
    const low = name.toLowerCase();
    out = out.replace(new RegExp(`(^|[.!?]\\s+)${name}\\b`, 'g'), `$1The ${low}`).replace(new RegExp(`\\b${name}\\b`, 'g'), `the ${low}`);
  }
  return out;
}

export function buildPair(id: string, trip: PairTrip, target: PairTarget, givens: number[]): JourneyScene | null {
  const pair = pairOf(trip);
  if (!pair) return null;
  const u = trip.units;
  const [A, B] = trip.names;
  const [sa, sb] = trip.speeds;
  const one = UNIT_ONE[u.time];
  const n = (v: Q) => num(v);
  const say = (text: string) => withThe(spoken(text, u), trip.names);
  const meet = pair.phases.find((p) => p.id === pair.meet) as PairPhase;
  const t = meet.time;
  const close = closingOf(pair) as Q;
  const pos = positions(pair);
  const mi = pair.phases.indexOf(meet);
  const gap = R.abs(R.sub(pos[mi].A, pos[mi].B));
  const dA = R.mul(sa, t);
  const dB = R.mul(sb, t);
  const back = pair.phases[mi + 1];
  const T = pair.phases.reduce((s, p) => R.add(s, p.time), R.ZERO);
  const text = (slot: string, v: Q) => pairText(slot, v, u);
  const w = (slot: string, v: Q | null): JourneyWrite => ({ at: slot, value: v, text: v ? (text(slot, v) as string) : '?' });
  const all = [sa, sb, t, close, gap, dA, dB, T, ...pair.phases.map((p) => p.time)];
  if (all.some((v) => n(v) === null)) return null;
  if (pair.phases.some((p) => text(`time:${p.id}`, p.time) === null)) return null;
  if (target.kind === 'total-time' && pair.phases.length < 2) return null;
  if (target.kind === 'dist' && target.mover === 'B' && trip.kind === 'towards') return null;

  const frames: JourneyFrame[] = [];
  let asks = 0;

  // ── The road, both lanes and the shared clock appear ───────────────────────
  const show: JourneyWrite[] = [w('speed:A', sa), w('speed:B', sb)];
  if (trip.kind === 'towards') show.push(w('total:dist', pair.road));
  pair.phases.forEach((p) => {
    if (p.id !== pair.meet && p.dir.A !== 0 && !R.eq(p.speed.A, sa)) show.push(w(`speed:A:${p.id}`, p.speed.A));
  });
  if (trip.kind === 'chase') show.push(w('dist:A:P1', null), w('time:P1', pair.phases[0].time));
  show.push(w(`time:${meet.id}`, null));
  if (back) show.push(w(`time:${back.id}`, null));
  if (target.kind === 'total-time') show.push(w('total:time', null));
  if (target.kind === 'dist') show.push(w(`dist:${target.mover}:${meet.id}`, null));
  show.push(w('close', null));
  frames.push({
    show: true,
    write: show,
    say: trip.kind === 'towards'
      ? say(`${A} starts at one end and ${B} at the other, coming towards each other. Each has a lane on the same road, and they share the clock strip under it.`)
      : say(`${A} sets off first. ${B} starts ${timeText(pair.phases[0].time, u)} later from the same place, going the same way, but faster. Each has a lane, and they share the clock strip.`),
  });

  // ── Catching up: the head start ─────────────────────────────────────────────
  if (trip.kind === 'chase') {
    const head = pair.phases[0].time;
    const line = `${n(sa)} × ${operand(head, false)} = ${n(gap)}`;
    const f: JourneyFrame = { ledger: line, write: [w('dist:A:P1', gap)], run: ['P1'], say: '' };
    if (trip.headMinutes && head.d !== 1) {
      const h = heard(head);
      f.say = say(`${n(trip.headMinutes)} minutes is ${h ?? n(head)} of an ${one}. In that time ${A} goes ${h ?? n(head)} of ${n(sa)}, which is ${distText(gap, u)}: a head start.`);
      f.ask = {
        prompt: withThe(`How far ahead is ${A}?`, trip.names),
        ...choose(id, 'h', `${n(sa)} × ${operand(head, false)}`, `${n(sa)} × ${n(trip.headMinutes)}`, `${n(sa)} + ${n(head)}`),
        ifNot: `Not quite. The speed is for a whole ${one}, so we use the time in ${one}s, not minutes.`,
      };
      asks++;
    } else {
      f.say = say(`In ${timeText(head, u)} alone, ${A} goes ${n(sa)} times ${n(head)}, which is ${distText(gap, u)}: a head start.`);
    }
    frames.push(f);
  }

  // ── How fast the gap closes ─────────────────────────────────────────────────
  {
    const right = trip.kind === 'towards' ? `${n(sa)} + ${n(sb)}` : `${n(sb)} − ${n(sa)}`;
    const other = trip.kind === 'towards' ? `${n(sa)} − ${n(sb)}` : `${n(sb)} + ${n(sa)}`;
    const f: JourneyFrame = {
      ledger: `${right} = ${n(close)}`,
      write: [w('close', close)],
      say: trip.kind === 'towards'
        ? say(`Every ${one}, ${A} takes ${distText(sa, u)} off the gap and ${B} takes ${distText(sb, u)}, so together the gap closes by ${distText(close, u)} each ${one}.`)
        : say(`Now both are moving the same way. Every ${one}, ${B} goes ${distText(sb, u)} and ${A} goes ${distText(sa, u)}, so ${B} gains only ${distText(close, u)} each ${one}.`),
    };
    if (asks < 2 && (trip.kind === 'chase' || R.cmp(sa, sb) !== 0)) {
      f.ask = {
        prompt: withThe(trip.kind === 'towards' ? `By how much does the gap close each ${one}?` : `By how much does ${B} catch up each ${one}?`, trip.names),
        ...choose(id, 'c', right, trip.kind === 'towards' && R.cmp(sa, sb) < 0 ? `${n(sb)} − ${n(sa)}` : other, ''),
        ifNot: trip.kind === 'towards'
          ? 'Not quite. They run towards each other, so both eat into the gap: we add the speeds.'
          : 'Not quite. They go the same way, so the gap closes only by the difference of the speeds.',
      };
      asks++;
    }
    frames.push(f);
  }

  // ── When they meet ─────────────────────────────────────────────────────────
  {
    const tt = timeText(t, u) as string;
    const plain = `${n(t)} ${u.time}`;
    frames.push({
      ledger: `${n(gap)} ÷ ${operand(close, true)} = ${n(t)}`,
      write: [w(`time:${meet.id}`, t)],
      run: [meet.id],
      ring: target.kind === 'meet-time' ? `time:${meet.id}` : undefined,
      say: say(`The gap of ${distText(gap, u)} closes by ${distText(close, u)} each ${one}: ${n(gap)} divided by ${n(close)} is ${
        tt === plain ? tt : `${n(t)} ${one}s, which is ${tt}`}. Then they meet.`),
    });
  }

  // ── How far a mover went ───────────────────────────────────────────────────
  const distFrame = (who: MoverId, ring: boolean): JourneyFrame => {
    const s = who === 'A' ? sa : sb;
    const d = who === 'A' ? dA : dB;
    const name = who === 'A' ? A : B;
    return {
      ledger: `${n(s)} × ${operand(t, false)} = ${n(d)}`,
      write: [w(`dist:${who}:${meet.id}`, d)],
      ring: ring ? `dist:${who}:${meet.id}` : undefined,
      say: trip.kind === 'chase' && who === 'B'
        ? say(`${name} went for ${timeText(t, u)} at ${speedText(s, u)}: that is ${distText(d, u)} from the start, where ${name} catches up.`)
        : say(`By then ${name} has gone ${n(s)} times ${n(t)}, which is ${distText(d, u)}.`),
    };
  };
  if (target.kind === 'dist') frames.push(distFrame(target.mover, true));
  else if (back) frames.push(distFrame('A', false));

  // ── Turning back ───────────────────────────────────────────────────────────
  if (back) {
    if (back.dir.A !== -1 || back.dir.B !== 0) return null;
    const vb = back.speed.A;
    const f: JourneyFrame = {
      ledger: `${n(dA)} ÷ ${operand(vb, true)} = ${n(back.time)}`,
      write: [w(`time:${back.id}`, back.time)],
      run: [back.id],
      say: say(`Then ${A} turns and runs back the ${distText(dA, u)} at ${speedText(vb, u)}: ${n(dA)} divided by ${n(vb)} is ${timeText(back.time, u)}. ${B}'s part is done.`),
    };
    if (asks < 2 && !R.eq(dA, pair.road)) {
      f.ask = {
        prompt: `How long does the run back take?`,
        ...choose(id, 'b', `${n(dA)} ÷ ${operand(vb, true)}`, `${n(pair.road)} ÷ ${operand(vb, true)}`, ''),
        ifNot: `Not quite. ${A} runs back only the ${spoken(distText(dA, u) as string, u)} already covered, not the whole road.`,
      };
      asks++;
    }
    frames.push(f);
  }

  // ── The whole time ─────────────────────────────────────────────────────────
  if (target.kind === 'total-time') {
    const line = `${pair.phases.map((p) => n(p.time)).join(' + ')} = ${n(T)}`;
    if (line.length > MAX_LEDGER_CHARS) return null;
    frames.push({
      ledger: line,
      write: [w('total:time', T)],
      ring: 'total:time',
      say: say(`Add the times on the clock strip: ${A} is back at the start after ${totalTimeText(T, u)}.`),
    });
  }

  // ── The check: both run again, and their distances add to (or differ by) the gap ──
  const check = trip.kind === 'towards'
    ? {
      line: `${n(sa)} × ${operand(t, false)} + ${n(sb)} × ${operand(t, false)} = ${n(gap)}`,
      say: say(`Let us run them again to check: in ${timeText(t, u)}, ${A} and ${B} together cover the whole ${distText(gap, u)}. They meet!`),
    }
    : {
      line: `${n(sb)} × ${operand(t, false)} − ${n(sa)} × ${operand(t, false)} = ${n(gap)}`,
      say: say(`Let us run them again to check: in ${timeText(t, u)}, ${B} goes farther than ${A} by exactly the ${distText(gap, u)} head start. They meet!`),
    };
  if (check.line.length > MAX_LEDGER_CHARS || frames.some((f) => f.ledger === check.line)) return null;

  const answer = answerOf(pair, target);
  if (!answer) return null;
  return {
    board: 'journey',
    id,
    title: withThe(trip.kind === 'towards' ? `${A} and ${B} run towards each other` : `${B} catches up with ${A}`, trip.names),
    units: u,
    legs: [],
    pair,
    givens,
    answer,
    lines: [{ kind: 'solve', frames }, { kind: 'check', frames: [{ replay: true, ledger: check.line, tick: true, say: check.say }] }],
  };
}

function answerOf(pair: JourneyPair, target: PairTarget): { at: string; value: Q } | null {
  const at = target.kind === 'meet-time' ? `time:${pair.meet}` : target.kind === 'total-time' ? 'total:time' : `dist:${target.mover}:${pair.meet}`;
  const v = pairTruth(pair, at);
  return v ? { at, value: v } : null;
}

// ── Where everything sits ────────────────────────────────────────────────────

export const LANE_H = 16;
export const LEGEND_ROW = 20;
const MIN_LANE_PX = 10;

/**
 * The type the two-mover picture is laid out for. CHECK_PAIR_TYPE is the board's own geometry
 * (12px labels), the one the truth rules check (pairProblems): it decides what the board says and
 * that it can be drawn. READ_PAIR_TYPE is what the view draws: the same strips with every word at
 * least the `label` type token (15px), the labels, braces, legend and ladder given the room that
 * needs. The strips themselves (road, lanes, clock, tokens) are the same in both.
 */
export interface PairType {
  /** Labels, legend, the strips' names and the brace totals, px. */
  px: number;
  /** A label character's width (extra bold, kept generous). */
  charPx: number;
  labelRow: number;
  legendRow: number;
  braceH: number;
  /** The gap card's text, px. */
  cardPx: number;
  /** The ladder (on a phone), px, a character's width and a row. */
  ledgerPx: number;
  ledgerCharPx: number;
  ledgerRow: number;
}

export const CHECK_PAIR_TYPE: PairType = {
  px: 12, charPx: 7.2, labelRow: LABEL_ROW, legendRow: LEGEND_ROW, braceH: BRACE_H, cardPx: 14, ledgerPx: 13, ledgerCharPx: 8, ledgerRow: LEDGER_ROW,
};
export const READ_PAIR_TYPE: PairType = {
  px: 15, charPx: 9, labelRow: 20, legendRow: 22, braceH: 32, cardPx: 15, ledgerPx: 15, ledgerCharPx: 9.3, ledgerRow: 22,
};

/** A label's width in a pair type (CHECK_PAIR_TYPE gives the board's own labelWidth). */
export function pairLabelWidth(text: string, t: PairType): number {
  return Math.ceil(text.length * t.charPx) + 6;
}

/** A ladder line's width in a pair type, with room for the tick. */
export function pairLedgerWidth(text: string, t: PairType): number {
  return Math.ceil(text.length * t.ledgerCharPx) + 22;
}

/** The label's top, by its level, in a row that starts at `rowY` (as board.ts labelTop, at the type's row). */
export function pairLabelTop(rowY: number, level: 0 | 1, levels: number, above: boolean, t: PairType): number {
  if (above) return rowY + (levels === 2 ? (level === 0 ? t.labelRow : 0) : 0);
  return rowY + level * t.labelRow;
}

export interface PairPiece {
  mover: MoverId;
  phase: string;
  x: number;
  w: number;
  /** Which way the mover runs here (the fill grows from that side). */
  dir: 1 | -1;
}

export interface PairLayout {
  legendY: number;
  legendRows: 1 | 2;
  roadBraceY: number | null;
  aRowY: number;
  aLevels: number;
  roadY: number;
  bRowY: number;
  bLevels: number;
  clockY: number;
  timeRowY: number;
  timeLevels: number;
  clockBraceY: number | null;
  cardY: number | null;
  ledgerY: number;
  ledgerCols: 1 | 2;
  height: number;
  pieces: PairPiece[];
  clock: Map<string, Span>;
  aLabels: PlacedLabel[];
  bLabels: PlacedLabel[];
  timeLabels: PlacedLabel[];
  problems: string[];
}

/** px along the road for an exact position. */
export function roadX(pair: JourneyPair, v: Q): number {
  return TRACK_X + Math.round((R.toNumber(v) / R.toNumber(pair.road)) * TRACK_W);
}

/** The legend's text for a mover: "Neha 5 m/s, then 4 m/s". */
export function legendText(scene: JourneyScene, who: MoverId, text: (slot: string) => string | undefined): string {
  const pair = scene.pair as JourneyPair;
  const m = pair.movers.find((x) => x.id === who) as JourneyPair['movers'][number];
  const later = pair.phases.map((p) => text(`speed:${who}:${p.id}`)).filter((x): x is string => !!x);
  const first = text(`speed:${who}`) ?? '';
  return [`${m.name} ${first}`.trim(), ...later.map((x) => `then ${x}`)].join(', ');
}

/** The words on the gap card: "Gap closes by 8 m each second", "Ravi gains 2 km each hour". */
export function closeLabel(pair: JourneyPair): string {
  return pair.kind === 'towards' ? 'Gap closes by' : `${pair.movers[1].name} gains`;
}

function widest(scene: JourneyScene): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of scene.lines.flatMap((l) => l.frames)) {
    for (const w of f.write ?? []) {
      const prev = out.get(w.at);
      if (!prev || w.text.length > prev.length) out.set(w.at, w.text);
    }
  }
  return out;
}

export function pairLayout(scene: JourneyScene, t: PairType = CHECK_PAIR_TYPE): PairLayout {
  const labelWidth = (text: string) => pairLabelWidth(text, t);
  const ledgerWidth = (text: string) => pairLedgerWidth(text, t);
  const problems: string[] = [];
  const pair = scene.pair as JourneyPair;
  const texts = widest(scene);
  const pos = positions(pair);
  const pieces: PairPiece[] = [];
  pair.phases.forEach((p, i) => {
    for (const who of ['A', 'B'] as const) {
      if (p.dir[who] === 0) continue;
      const x0 = roadX(pair, pos[i][who]);
      const x1 = roadX(pair, pos[i + 1][who]);
      pieces.push({ mover: who, phase: p.id, x: Math.min(x0, x1), w: Math.abs(x1 - x0), dir: p.dir[who] as 1 | -1 });
    }
  });
  for (const pc of pieces) if (pc.w < MIN_LANE_PX) problems.push(`${pc.mover} in ${pc.phase} is too short to see on the road`);
  const T = pair.phases.reduce((s, p) => R.add(s, p.time), R.ZERO);
  const clock = new Map<string, Span>();
  let run = R.ZERO;
  for (const p of pair.phases) {
    const x0 = Math.round((R.toNumber(run) / R.toNumber(T)) * TRACK_W);
    run = R.add(run, p.time);
    const x1 = Math.round((R.toNumber(run) / R.toNumber(T)) * TRACK_W);
    clock.set(p.id, { x: TRACK_X + x0, w: x1 - x0 });
    if (x1 - x0 < MIN_CLOCK_PX) problems.push(`${p.id} is too short to see on the clock strip`);
  }

  // Distance labels: A's over the road, B's under it.
  const items = (who: MoverId) => pieces
    .filter((pc) => pc.mover === who && texts.has(`dist:${who}:${pc.phase}`))
    .map((pc) => ({ slot: `dist:${who}:${pc.phase}`, cx: pc.x + pc.w / 2, w: labelWidth(texts.get(`dist:${who}:${pc.phase}`) as string) }));
  const aLabels = place(items('A'), problems, 'over the road');
  const bLabels = place(items('B'), problems, 'under the road');
  const timeLabels = place(pair.phases.filter((p) => texts.has(`time:${p.id}`)).map((p) => {
    const sp = clock.get(p.id) as Span;
    return { slot: `time:${p.id}`, cx: sp.x + sp.w / 2, w: labelWidth(texts.get(`time:${p.id}`) as string) };
  }), problems, 'under the clock strip');

  // The legend: both movers on one row if they fit, else one row each.
  const full = (who: MoverId) => legendText(scene, who, (slot) => texts.get(slot));
  const legendW = (who: MoverId) => labelWidth(full(who)) + 18;
  const legendRows: 1 | 2 = legendW('A') + legendW('B') + 12 <= BOARD_W ? 1 : 2;
  for (const who of ['A', 'B'] as const) if (legendW(who) > BOARD_W) problems.push(`the legend for ${who} is too long for a phone`);

  let y = 0;
  const legendY = y;
  y += legendRows * t.legendRow + 2;
  const roadBraceY = texts.has('total:dist') ? y : null;
  if (roadBraceY !== null) y += t.braceH;
  const aLevels = aLabels.some((p) => p.level === 1) ? 2 : aLabels.length > 0 ? 1 : 0;
  const aRowY = y;
  y += aLevels * t.labelRow + 2;
  const roadY = y;
  y += 2 * LANE_H + 3;
  const bRowY = y;
  const bLevels = bLabels.some((p) => p.level === 1) ? 2 : bLabels.length > 0 ? 1 : 0;
  y += bLevels * t.labelRow + 8;
  const clockY = y;
  y += CLOCK_H + 3;
  const timeRowY = y;
  const timeLevels = timeLabels.some((p) => p.level === 1) ? 2 : timeLabels.length > 0 ? 1 : 0;
  y += timeLevels * t.labelRow;
  const clockBraceY = texts.has('total:time') ? y : null;
  if (clockBraceY !== null) y += t.braceH;
  const cardY = texts.has('close') ? y + 4 : null;
  if (cardY !== null) {
    y += CARD_H + 4;
    if (labelWidth(`${closeLabel(pair)} ${texts.get('close')}`) + 24 > BOARD_W) problems.push('the gap card is too long for a phone');
  }
  const lines = ledgerLines(scene);
  const cols: 1 | 2 = lines.every((l) => ledgerWidth(l) <= BOARD_W / 2 - 6) ? 2 : 1;
  const rows = Math.ceil(lines.length / cols);
  const ledgerY = y + 6;
  for (const l of lines) if (ledgerWidth(l) > BOARD_W - 8) problems.push(`the ladder line "${l}" is too long for a phone`);
  return {
    legendY, legendRows, roadBraceY, aRowY, aLevels, roadY, bRowY, bLevels, clockY, timeRowY, timeLevels, clockBraceY, cardY,
    ledgerY, ledgerCols: cols, height: ledgerY + rows * t.ledgerRow + 6, pieces, clock, aLabels, bLabels, timeLabels, problems,
  };
}

/** Where a mover's token stands (px) after `done` phases. */
export function pairTokenX(pair: JourneyPair, who: MoverId, done: number): number {
  const pos = positions(pair);
  return roadX(pair, pos[Math.max(0, Math.min(done, pair.phases.length))][who]);
}

/** Where the shared clock's "now" marker stands after `done` phases. */
export function pairClockX(layout: PairLayout, pair: JourneyPair, done: number): number {
  if (done <= 0) return TRACK_X;
  const sp = layout.clock.get(pair.phases[Math.min(done, pair.phases.length) - 1].id);
  return sp ? sp.x + sp.w : TRACK_X;
}

// ── Truth rules ──────────────────────────────────────────────────────────────

/**
 * Two movers: the road and phases are true (each distance is speed × time, positions stay on
 * the road, they meet exactly at the end of the meeting phase and not before, the gap closes by
 * the sum of the speeds towards each other and by the difference when catching up, and their
 * distances add to or differ by the gap); the drawing is to scale (lanes, tokens and the clock
 * within a pixel); and every move keeps the journey board's frame rules.
 */
export function pairProblems(scene: JourneyScene): string[] {
  const out: string[] = [];
  const pair = scene.pair;
  if (!pair) return ['not a two-mover scene'];
  if (scene.legs.length > 0) out.push('a two-mover scene has no legs');
  const [ma, mb] = pair.movers;
  if (ma?.id !== 'A' || mb?.id !== 'B' || ma.tone !== 'a' || mb.tone !== 'b') out.push('movers are A (indigo) and B (teal)');
  if (pair.phases.length === 0 || pair.phases.length > 4) out.push('one to four phases');
  if (R.sign(pair.road) <= 0) out.push('the road has no length');
  const ids = new Set<string>();
  for (const p of pair.phases) {
    if (ids.has(p.id)) out.push(`phase ${p.id} is used twice`);
    ids.add(p.id);
    if (R.sign(p.time) <= 0) out.push(`phase ${p.id} takes no time`);
    for (const who of ['A', 'B'] as const) {
      if (p.dir[who] !== 0 && R.sign(p.speed[who]) <= 0) out.push(`phase ${p.id}: ${who} moves with no speed`);
      if (p.dir[who] === 0 && !R.isZero(p.speed[who])) out.push(`phase ${p.id}: ${who} stands but has a speed`);
    }
  }
  if (out.length > 0) return out;
  const pos = positions(pair);
  pos.forEach((p, i) => {
    for (const who of ['A', 'B'] as const) {
      if (R.sign(p[who]) < 0 || R.cmp(p[who], pair.road) > 0) out.push(`${who} leaves the road after ${i} phases`);
    }
  });
  const mi = pair.phases.findIndex((p) => p.id === pair.meet);
  if (mi < 0) return [...out, 'there is no meeting phase'];
  const m = pair.phases[mi];
  const gap = R.abs(R.sub(pos[mi].A, pos[mi].B));
  if (!R.eq(pos[mi + 1].A, pos[mi + 1].B)) out.push('they do not meet at the end of the meeting phase');
  if (pos.slice(0, mi + 1).some((p, i) => i > 0 && R.eq(p.A, p.B))) out.push('they meet before the meeting phase ends');
  if (R.isZero(gap)) out.push('there is no gap to close');
  const close = closingOf(pair) as Q;
  const dA = R.mul(m.speed.A, m.time);
  const dB = R.mul(m.speed.B, m.time);
  if (pair.kind === 'towards') {
    if (!R.isZero(pair.start.A) || !R.eq(pair.start.B, pair.road)) out.push('towards each other: they start at the two ends');
    if (m.dir.A !== 1 || m.dir.B !== -1) out.push('towards each other: A runs right and B runs left');
    if (!R.eq(close, R.add(m.speed.A, m.speed.B))) out.push('towards each other, the gap closes by the sum of the speeds');
    if (!R.eq(R.add(dA, dB), gap)) out.push('towards each other, their distances must add to the gap');
  } else {
    if (!R.isZero(pair.start.A) || !R.isZero(pair.start.B)) out.push('catching up: both start at the left end');
    if (m.dir.A !== 1 || m.dir.B !== 1) out.push('catching up: both run the same way');
    if (pair.phases.slice(0, mi).some((p) => p.dir.B !== 0 || p.dir.A !== 1)) out.push('catching up: only A moves before the chase');
    if (!R.eq(close, R.abs(R.sub(m.speed.B, m.speed.A)))) out.push('catching up, the gap closes by the difference of the speeds');
    if (!R.eq(R.sub(dB, dA), gap)) out.push('catching up, their distances must differ by the gap');
    if (!R.eq(pos[mi + 1].B, pair.road)) out.push('catching up: the road ends where they meet');
  }
  if (!R.eq(R.div(gap, close), m.time)) out.push('the meeting time is not the gap divided by how fast it closes');

  // The drawing: lanes, tokens and clock to scale.
  const layout = pairLayout(scene);
  out.push(...layout.problems);
  const T = pair.phases.reduce((s, p) => R.add(s, p.time), R.ZERO);
  let runT = R.ZERO;
  pair.phases.forEach((p, i) => {
    runT = R.add(runT, p.time);
    const c = layout.clock.get(p.id);
    if (!c || Math.abs(c.x + c.w - (TRACK_X + (R.toNumber(runT) / R.toNumber(T)) * TRACK_W)) > 1) out.push(`phase ${p.id} is not to scale on the clock strip`);
    for (const who of ['A', 'B'] as const) {
      const want = TRACK_X + (R.toNumber(pos[i + 1][who]) / R.toNumber(pair.road)) * TRACK_W;
      if (Math.abs(pairTokenX(pair, who, i + 1) - want) > 1) out.push(`${who}'s token is not where the time gone puts it after ${p.id}`);
    }
  });
  for (const pc of layout.pieces) {
    const i = pair.phases.findIndex((p) => p.id === pc.phase);
    const a = R.toNumber(pos[i][pc.mover]);
    const b = R.toNumber(pos[i + 1][pc.mover]);
    const lo = TRACK_X + (Math.min(a, b) / R.toNumber(pair.road)) * TRACK_W;
    const hi = TRACK_X + (Math.max(a, b) / R.toNumber(pair.road)) * TRACK_W;
    if (Math.abs(pc.x - lo) > 1 || Math.abs(pc.x + pc.w - hi) > 1) out.push(`${pc.mover}'s lane in ${pc.phase} is not to scale`);
  }

  // The moves.
  out.push(...frameProblems(scene, {
    truth: (slot) => pairTruth(pair, slot),
    textOf: (slot, v) => pairText(slot, v, scene.units),
    family: pairFamily,
    extraKnown: [R.q(2)],
    motion: (f, s, next, at) => {
      const p: string[] = [];
      if (f.drive) p.push(`${at}: two movers run phases, not legs`);
      (f.run ?? []).forEach((id, k) => {
        const idx = pair.phases.findIndex((x) => x.id === id);
        if (idx !== s.driven + k) p.push(`${at}: phase ${id} runs out of order`);
        const ph = pair.phases[idx];
        if (!ph) return;
        if (!next.get(`time:${ph.id}`)) p.push(`${at}: phase ${id} runs before its time is on the board`);
        for (const who of ['A', 'B'] as const) {
          if (ph.dir[who] === 0) continue;
          const shown = [`speed:${who}:${ph.id}`, `speed:${who}`].find((slot) => next.get(slot));
          const v = shown ? next.get(shown) : null;
          if (!v || !R.eq(v, ph.speed[who])) p.push(`${at}: ${who} runs in ${id} before its speed is on the board`);
        }
      });
      return p;
    },
    steps: pair.phases.length,
  }));
  return out;
}
