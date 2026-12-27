/**
 * The journey board's lesson adapter: reads a speed question's "Explain it to me"
 * lesson (written and checked offline, src/data/teach/scripts.json), reads its story
 * lines into a trip (story.ts), builds the scene (build.ts), and splices it into the
 * lesson (src/lib/living/lessonParts.ts):
 *   intro  the lesson's beats before its working for this trip, played as written;
 *   scene  the journey board;
 *   after  only when the question asks for more than the scene works out (a clock time
 *          of arrival): the lesson's own beats from where it writes the trip's total time.
 *
 * A Living lesson is returned only when every one of these holds:
 *   - every clause of the lesson's story lines is a shape the board reads, in one set of units;
 *   - every value the scene works out is a number the lesson itself writes (so the board
 *     and the lesson tell the same trip);
 *   - the lesson does not write its answer before the working the scene replaces;
 *   - the scene's ringed value is the keyed answer, in the keyed answer's own unit, or the
 *     lesson writes that value and its own (offline-checked) ending takes it to the answer;
 *   - the scene passes every truth rule (journeyProblems).
 * Otherwise null: the ordinary lesson plays. Two movers, trains, unit changes and "none
 * of these" keep their lessons for now. Nothing here grades, scores or saves, and nothing
 * calls a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { numbersIn, parseNum, timeForms } from './arith';
import { buildJourney, type Target } from './build';
import { journeyProblems } from './checks';
import { parseTrip, type Trip } from './story';
import type { JourneyScene, TimeUnit } from './types';

/** Chapters (topic-tree nodes) the journey board serves: Grade 5 only for now. */
export const JOURNEY_NODES: ReadonlySet<string> = new Set(['gr5_speed']);

// ── Reading the lesson ───────────────────────────────────────────────────────

interface Line {
  beat: number;
  op: number;
  text: string;
  label: boolean;
  tone?: string;
}

function writes(beats: TeachBeat[]): Line[] {
  const out: Line[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op !== 'write') return;
    const text = op.text.replace(/(\d),(\d{3})\b/g, '$1$2').replace(/−|–/g, '−').replace(/\s+/g, ' ').trim();
    out.push({ beat, op: i, text, label: !!op.label, tone: op.tone });
  }));
  return out;
}

/** The value a maths line comes to: the number after its last "=". */
function resultOf(text: string): Q | null {
  const parts = text.split('=');
  if (parts.length < 2) return null;
  return parseNum(parts[parts.length - 1].replace(/[()]/g, ''));
}

function storyText(beats: TeachBeat[], upto: number): string {
  const parts: string[] = [];
  for (const b of beats.slice(0, upto)) {
    parts.push(b.say);
    for (const op of b.board ?? []) if (op.op === 'write') parts.push(op.text);
  }
  return parts.join(' \n ');
}

/** Numbers the child has heard or seen before the scene starts. */
function givensBefore(beats: TeachBeat[], start: { beat: number; op: number }): number[] {
  const nums = new Set<number>(numbersIn(storyText(beats, start.beat)).filter((v) => v.d === 1 || R.decimalText(v, 3) !== null).map(R.toNumber));
  (beats[start.beat]?.board ?? []).forEach((op, i) => {
    if (i < start.op && op.op === 'write') numbersIn(op.text).forEach((v) => nums.add(R.toNumber(v)));
  });
  return Array.from(nums).filter((n) => Number.isFinite(n) && Number.isInteger(n * 1000));
}

// ── The keyed answer ─────────────────────────────────────────────────────────

const SECONDS: Record<TimeUnit, number> = { h: 3600, min: 60, s: 1 };

type Keyed =
  | { kind: 'time'; seconds: Q; minutesOnly: boolean }
  | { kind: 'speed'; v: Q; unit: string }
  | { kind: 'dist'; v: Q; unit: string }
  | { kind: 'bare'; v: Q }
  | { kind: 'clock' };

function keyedOf(text: string): Keyed | null {
  const t = text.toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ').trim();
  if (/\b\d{1,2}:\d{2}\b/.test(t)) return /^\d{1,2}:\d{2} ?(?:am|pm|a\.m\.|p\.m\.)?$/.test(t) ? { kind: 'clock' } : null;
  if (/^\d+(\.\d+)?$/.test(t)) return { kind: 'bare', v: parseNum(t) as Q };
  let m = /^(\d+(?:\.\d+)?) ?(km\/hr|km\/h|kmph|km per hour|m\/s|m\/sec|metres per second|meters per second|cm\/s|cm\/min|m\/min)$/.exec(t);
  if (m) {
    const unit = m[2].startsWith('km') ? 'km/hr' : /^(m\/s|m\/sec|metres per second|meters per second)$/.test(m[2]) ? 'm/s' : m[2];
    return { kind: 'speed', v: parseNum(m[1]) as Q, unit };
  }
  m = /^(\d+(?:\.\d+)?) ?(km|kilometres?|m|metres?|meters?|cm|centimetres?|miles)$/.exec(t);
  if (m) {
    const unit = m[2].startsWith('k') ? 'km' : m[2].startsWith('c') ? 'cm' : m[2] === 'miles' ? 'miles' : 'm';
    return { kind: 'dist', v: parseNum(m[1]) as Q, unit };
  }
  // Times: "6 hours 30 minutes", "37.5 minutes", "2 hours", "10 sec".
  const re = /(\d+(?:\.\d+)?) ?(hours?|hrs?|h|minutes?|mins?|min|seconds?|secs?|sec|s)\b/g;
  let seconds = R.ZERO;
  let found = 0;
  let hours = false;
  let rest = t;
  while ((m = re.exec(t)) !== null) {
    const unit: TimeUnit = /^h/.test(m[2]) ? 'h' : /^m/.test(m[2]) ? 'min' : 's';
    if (unit === 'h') hours = true;
    seconds = R.add(seconds, R.mul(parseNum(m[1]) as Q, R.q(SECONDS[unit])));
    found++;
    rest = rest.replace(m[0], ' ');
  }
  if (found === 0 || /[a-z0-9]/.test(rest.replace(/\band\b/g, ''))) return null;
  return { kind: 'time', seconds, minutesOnly: !hours && /min/.test(t) };
}

/** The keyed answer read with the unit the lesson's own answer line gives a bare number ("Time = 2 hours"). */
function keyedWithUnit(keyed: Keyed, beats: TeachBeat[]): Keyed | null {
  if (keyed.kind !== 'bare') return keyed;
  const line = writes(beats).find((w) => w.tone === 'answer');
  if (!line) return null;
  const text = line.text.replace(/^[A-Za-z ]+=\s*/, '');
  const k = keyedOf(text);
  if (!k || k.kind === 'bare' || k.kind === 'clock') return null;
  const v = k.kind === 'time' ? null : k.v;
  if (k.kind === 'time') {
    // The bare number must be the answer line's number.
    const ns = numbersIn(text);
    return ns.length === 1 && R.eq(ns[0], keyed.v) ? k : null;
  }
  return v && R.eq(v, keyed.v) ? k : null;
}

// ── What the question asks ───────────────────────────────────────────────────

interface Pick {
  target: Target;
  minutes: boolean;
  /** The scene ends short of the answer (a clock time): the lesson takes over from the total time. */
  handBack: boolean;
}

function pickTarget(trip: Trip, keyed: Keyed): Pick | null {
  const legs = trip.legs;
  const single = legs.length === 1;
  const T = legs.reduce((s, l) => R.add(s, l.time as Q), R.ZERO);
  const D = legs.reduce((s, l) => R.add(s, l.dist as Q), R.ZERO);
  const avg = R.div(D, T);
  const u = trip.units;
  if (keyed.kind === 'clock') return single ? null : { target: { kind: 'total-time' }, minutes: false, handBack: true };
  if (keyed.kind === 'time') {
    const v = R.div(keyed.seconds, R.q(SECONDS[u.time]));
    const minutes = keyed.minutesOnly && u.time === 'h';
    if (!single && R.eq(v, T)) return { target: { kind: 'total-time' }, minutes, handBack: false };
    for (let i = legs.length - 1; i >= 0; i--) {
      const l = legs[i];
      if (l.kind === 'move' && !l.timeGiven && R.eq(l.time as Q, v)) return { target: { kind: 'leg-time', leg: i }, minutes, handBack: false };
    }
    return null;
  }
  if (keyed.kind === 'speed') {
    if (keyed.unit !== u.speed) return null;
    if (!single) return R.eq(keyed.v, avg) ? { target: { kind: 'avg' }, minutes: false, handBack: false } : null;
    return R.eq(keyed.v, avg) ? { target: { kind: 'leg-speed', leg: 0 }, minutes: false, handBack: false } : null;
  }
  if (keyed.kind === 'dist') {
    if (keyed.unit !== u.dist) return null;
    if (single) {
      const l = legs[0];
      if (trip.asks === 'piece' && l.time && (l.time as Q).d === 1 && R.eq(keyed.v, R.div(D, l.time as Q))) {
        return { target: { kind: 'piece', leg: 0 }, minutes: false, handBack: false };
      }
      return R.eq(keyed.v, D) && l.distFrom === 'computed' ? { target: { kind: 'leg-dist', leg: 0 }, minutes: false, handBack: false } : null;
    }
    if (R.eq(keyed.v, D)) return { target: { kind: 'total-dist' }, minutes: false, handBack: false };
    for (let i = legs.length - 1; i >= 0; i--) {
      const l = legs[i];
      if (l.kind === 'move' && l.distFrom === 'computed' && R.eq(l.dist as Q, keyed.v)) return { target: { kind: 'leg-dist', leg: i }, minutes: false, handBack: false };
    }
  }
  return null;
}

// ── Splicing ─────────────────────────────────────────────────────────────────

export function journeyFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<JourneyScene> | null {
  return attempt(questionId, beats, correctOptionText, () => undefined);
}

/** Why the board made no scene for this lesson (for coverage reports and the tests), or null when it made one. */
export function whyNotJourney(questionId: string, beats: TeachBeat[], correctOptionText: string): string | null {
  const reasons: string[] = [];
  const lesson = attempt(questionId, beats, correctOptionText, (r) => reasons.push(r));
  return lesson ? null : reasons.length > 0 ? reasons.join(' | ') : 'no scene';
}

function attempt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  why: (reason: string) => void,
): LivingLesson<JourneyScene> | null {
  const all = writes(beats);
  const maths = all.filter((w) => !w.label);
  if (maths.length === 0) { why('the lesson writes no maths'); return null; }
  const first = maths[0];
  const story = all.filter((w) => w.label && w.tone === 'given' && (w.beat < first.beat || (w.beat === first.beat && w.op < first.op)));
  if (story.length === 0) { why('no story lines'); return null; }
  const trip = parseTrip(story.map((w) => w.text));
  if (!trip) { why(`the story is not a trip this board reads: ${story.map((w) => w.text).join(' / ')}`); return null; }
  const k0 = keyedOf(correctOptionText);
  const keyed = k0 && keyedWithUnit(k0, beats);
  if (!keyed) { why(`the keyed answer "${correctOptionText}" is not one this board reads`); return null; }
  const pick = pickTarget(trip, keyed);
  if (!pick) { why(`the keyed answer "${correctOptionText}" is not a value of this trip in its units`); return null; }

  // Build once with no givens to learn what the scene works out, then find where the lesson does that working.
  const draft = buildJourney({ id: questionId, trip, target: pick.target, givens: [], minutes: pick.minutes });
  if (!draft) { why('the scene could not be written tidily'); return null; }
  const computed: Array<{ slot: string; v: Q }> = [];
  for (const f of draft.lines.flatMap((l) => l.frames)) {
    for (const w of f.write ?? []) if (w.value && f.ledger && !f.tick) computed.push({ slot: w.at, v: w.value });
  }
  const formsOf = (c: { slot: string; v: Q }) => (c.slot.startsWith('time:') || c.slot === 'total:time' ? timeForms(c.v, trip.units.time) : [c.v]);
  // Every value the scene works out, the lesson writes too.
  const lessonNums = maths.flatMap((w) => numbersIn(w.text));
  const labelTimes = all.filter((w) => w.label && w.tone !== 'given').map((w) => normaliseTime(w.text));
  const inLabel = (c: { slot: string; v: Q }) => {
    if (!(c.slot.startsWith('time:') || c.slot === 'total:time') || trip.units.time !== 'h') return false;
    const hm = hoursMinutesText(c.v);
    return hm !== null && labelTimes.some((t) => new RegExp(`=\\s*${hm}\\s*$`).test(t));
  };
  for (const c of computed) {
    if (!formsOf(c).some((v) => lessonNums.some((x) => R.eq(x, v))) && !inLabel(c)) {
      why(`the scene works out ${c.slot} = ${c.v.n}/${c.v.d}, which the lesson never writes`);
      return null;
    }
  }
  // The scene starts at the lesson's first maths line that comes to one of those values (earlier ones are traps it discusses).
  const startLine = maths.find((w) => {
    const r = resultOf(w.text);
    return r !== null && computed.some((c) => formsOf(c).some((v) => R.eq(v, r)));
  });
  if (!startLine) { why('no lesson line does the working the scene does'); return null; }
  // Working written earlier in the same beat ("45/60 = 3/4" before "60 × 3/4 = 45") belongs to the scene too.
  const firstInBeat = maths.find((w) => w.beat === startLine.beat) as Line;
  let start = { beat: startLine.beat, op: firstInBeat.op };
  // Take over the lesson's own picture of the trip, when it draws one just before (never the story beat).
  const before = maths.filter((w) => w.beat < startLine.beat);
  const lastBefore = before.length > 0 ? before[before.length - 1].beat : 0;
  for (let i = Math.max(1, lastBefore + 1); i < startLine.beat; i++) {
    const ops = beats[i].board ?? [];
    if (ops.some((op) => op.op === 'figure') && !ops.some((op) => op.op === 'write' && op.tone === 'given')) {
      start = { beat: i, op: 0 };
      break;
    }
  }
  const answered = answeredAt(beats);
  if (answered >= 0 && answered < start.beat) { why('the lesson answers before its working'); return null; }

  const scene = buildJourney({ id: questionId, trip, target: pick.target, givens: givensBefore(beats, start), minutes: pick.minutes });
  if (!scene) { why('the scene could not be written tidily'); return null; }

  let lesson: LivingLesson<JourneyScene>;
  if (!pick.handBack) {
    lesson = assembleLesson(beats, scene, start);
  } else {
    // The lesson's own ending takes it from the total time to the clock time.
    const T = scene.answer.value;
    const hm = hoursMinutesText(T);
    const reached = all.find((w) => {
      if (w.beat < start.beat) return false;
      if (!w.label) {
        const r = resultOf(w.text);
        return r !== null && timeForms(T, trip.units.time).slice(0, 2).some((v) => R.eq(v, r));
      }
      return hm !== null && new RegExp(`=\\s*${hm}\\s*$`).test(normaliseTime(w.text));
    });
    if (!reached) { why('the lesson never writes the total time the scene works out'); return null; }
    if (answered >= 0 && answered <= reached.beat) { why('the lesson answers before it reaches the total time'); return null; }
    if (reached.beat >= beats.length - 1) { why('nothing after the total time'); return null; }
    lesson = assembleLesson(beats, scene, start, reached.beat);
    if (lesson.after.length === 0) { why('nothing after the scene'); return null; }
  }
  const problems = journeyProblems(lesson.scene);
  if (problems.length > 0) { why(problems.join('; ')); return null; }
  return lesson;
}

function normaliseTime(text: string): string {
  return text.toLowerCase()
    .replace(/\b(?:hours?|hrs?)\b/g, 'h')
    .replace(/\b(?:minutes?|mins?)\b/g, 'min')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "4 h 30 min", "4 h" for a time in hours (whole minutes), as normaliseTime writes it. */
function hoursMinutesText(v: Q): string | null {
  const mins = R.mul(v, R.q(60));
  if (mins.d !== 1) return null;
  const h = Math.floor(mins.n / 60);
  const m = mins.n % 60;
  return m === 0 ? `${h} h` : h === 0 ? `${m} min` : `${h} h ${m} min`;
}
