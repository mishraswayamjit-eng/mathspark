/**
 * Round 2 of the geometry board's lesson readers (design:
 * design/living-maths/boards/triangles-angles-round2.md), for questions neither ./fromLesson.ts
 * nor ./fromLessonMore.ts can serve (both are tried first, unchanged). Many of these lessons draw
 * no figure, or only one the board cannot draw; here the figure is BUILT from the numbers the
 * question or the lesson states, when those numbers fix it completely.
 *
 * Same contract as the first readers:
 *   - every number on the stage is one the question (its given lines) or the lesson (its lines and
 *     words before the scene starts) states;
 *   - nothing is worked out before the scene starts, except where the scene is the lesson's own
 *     example or later step and the lesson's earlier beats are played as written (the intro);
 *   - the scene agrees with the answer: it ends on the keyed answer and the question asks for
 *     exactly that, or the lesson itself writes the scene's value and its own remaining beats
 *     (checked offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (./checks.ts with ./claimsRound2.ts).
 * Questions about compass bearings or clocks never get one (held back by the owner).
 * Nothing here grades, scores or saves, and nothing calls a model.
 */

import type { AnglesFigure, FigureSpec, TriangleFigure } from '@/lib/figures/types';
import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { add, cmp, div, eq, mul, q, sub, type Q } from '../build/rational';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { buildGeoScene } from './build';
import { buildIsoBase } from './buildMore';
import { buildCrossingThree, buildHalfNext, buildTurnRest } from './buildRound2Angles';
import { buildExterior, buildIsoPlus, buildReach, buildTriParts, type TriPartsAngle } from './buildRound2Triangles';
import { geometryProblems } from './checks';
import { beatReaching, numbersOf, resultOf, workStarts } from './lessonRead';
import { keyedNumber, parseAngle, parseNumber } from './numbers';
import type { GeoScene, Unit } from './types';

const HELD_BACK = /\b(north|south|east|west|bearings?|compass|clocks?|o'clock|hour hand|minute hand)\b/i;

type At = { beat: number; op: number };

/** A scene, where it starts in the lesson, and how it ends. */
interface Plan {
  scene: GeoScene;
  start: At;
  /** The question asks for exactly the scene's value (a matching keyed answer may end the lesson). */
  asksResult: boolean;
  /** Where the lesson reaches the scene's value, when the reader knows it better than the first line that writes it. */
  reached?: number;
}

interface Written { beat: number; op: number; text: string; given: boolean; label: boolean }

function writesIn(beats: TeachBeat[]): Written[] {
  const out: Written[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((o: BoardOp, op) => {
    if (o.op === 'write') out.push({ beat, op, text: o.text, given: o.tone === 'given', label: !!o.label });
  }));
  return out;
}

const working = (w: Written) => !w.given && !w.label;
const before = (w: { beat: number; op: number }, at: At) => w.beat < at.beat || (w.beat === at.beat && w.op < at.op);

interface Lesson {
  id: string;
  beats: TeachBeat[];
  writes: Written[];
  /** The question as the lesson states it: its given lines. */
  given: string;
  answered: number;
  keyedText: string;
}

/** What the lesson states before `at`: its given lines, its labels and its words. */
function statedBefore(l: Lesson, at: At): Q[] {
  const texts = [l.given];
  for (const w of l.writes) if (w.label && before(w, at)) texts.push(w.text);
  for (let b = 0; b <= at.beat && b < l.beats.length; b++) texts.push(l.beats[b].say);
  return numbersOf(texts.join(' \n '));
}

const has = (vs: Q[], v: Q) => vs.some((x) => eq(x, v));

/** Nothing worked out before `at`: only the question, labels, and the question restated with a "?". */
function nothingWorkedBefore(l: Lesson, at: At): boolean {
  return !l.writes.some((w) => before(w, at) && working(w) && !w.text.includes('?'));
}

export function round2FromLesson(questionId: string, beats: TeachBeat[], keyedText: string): LivingLesson<GeoScene> | null {
  const writes = writesIn(beats);
  const given = writes.filter((w) => w.given).map((w) => w.text).join(' \n ');
  const l: Lesson = { id: questionId, beats, writes, given, answered: answeredAt(beats), keyedText };
  if (HELD_BACK.test(given) || beats.some((b) => HELD_BACK.test(b.say))) return null;
  const readers = [triPartsPlan, reachPlan, exteriorPlan, isoPlusPlan, thirdAnglePlan, crossingThreePlan, halfNextPlan, turnRestPlan, isoCasePlan, triAreaPlan, laterFigurePlan, labelSumPlan, examplePlan];
  for (const read of readers) {
    let plan: Plan | null = null;
    try { plan = read(l); } catch { plan = null; }
    if (!plan) continue;
    const done = finish(l, plan);
    if (done) return done;
  }
  return null;
}

function finish(l: Lesson, p: Plan): LivingLesson<GeoScene> | null {
  if (geometryProblems(p.scene).length > 0) return null;
  if (l.answered >= 0 && l.answered <= p.start.beat) return null;
  const v = p.scene.result.value;
  const keyed = keyedNumber(l.keyedText, p.scene.result.family, p.scene.result.unit);
  if (p.reached === undefined && p.asksResult && keyed && eq(keyed, v)) return assembleLesson(l.beats, p.scene, p.start);
  const reached = p.reached ?? beatReaching(l.beats, p.start.beat, v);
  if (reached < p.start.beat || reached >= l.beats.length - 1) return null;
  if (l.answered >= 0 && reached > l.answered) return null;
  return assembleLesson(l.beats, p.scene, p.start, reached);
}

function figures(beats: TeachBeat[]): Array<{ spec: FigureSpec; beat: number; op: number }> {
  const out: Array<{ spec: FigureSpec; beat: number; op: number }> = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((o, op) => { if (o.op === 'figure') out.push({ spec: o.spec, beat, op }); }));
  return out;
}

// ── Triangles: angles that are equal parts (and perhaps an extra) ─────────────

/** "x" (1, 0), "3x" (3, 0), "x + 20" (1, 20): parts of a letter and a known extra. */
function letterTerm(text: string): { k: number; letter: string; extra: Q | null } | null {
  const m = /^\s*(\d*)\s*([a-z])\s*(?:\+\s*(\d+(?:\.\d+)?)\s*°?)?\s*$/i.exec(text);
  if (!m) return null;
  return { k: m[1] ? Number(m[1]) : 1, letter: m[2], extra: m[3] ? parseNumber(m[3]) : null };
}

/** "x + 3x + x + 20 = 180": the letter's count and the numbers added, or null. */
function sumEquation(text: string): { k: number; letter: string; extra: Q } | null {
  const m = /^(.*)=\s*180\s*°?\s*$/.exec(text);
  if (!m) return null;
  let k = 0;
  let extra = q(0);
  let letter = '';
  for (const raw of m[1].split('+')) {
    const t = raw.trim();
    const lt = /^(\d*)\s*([a-z])$/i.exec(t);
    if (lt) {
      if (letter && letter !== lt[2]) return null;
      letter = lt[2];
      k += lt[1] ? Number(lt[1]) : 1;
      continue;
    }
    const n = /^(\d+(?:\.\d+)?)\s*°?$/.exec(t);
    if (!n) return null;
    extra = add(extra, parseNumber(n[1])!);
  }
  return letter ? { k, letter, extra } : null;
}

function triPartsPlan(l: Lesson): Plan | null {
  if (!/\btriang/i.test(l.given + ' ' + l.beats.map((b) => b.say).join(' '))) return null;
  const start = workStarts(l.beats);
  if (!start) return null;
  let angles: TriPartsAngle[] | null = null;
  let ratio = false;
  const r = /ratio\s+(\d+)\s*:\s*(\d+)\s*:\s*(\d+)/i.exec(l.given);
  if (r && /\bangles?\b/i.test(l.given)) {
    ratio = true;
    angles = [Number(r[1]), Number(r[2]), Number(r[3])].map((p) => ({ parts: p, label: `${p} parts` }));
  } else {
    // The angles written with one letter: "Angles: x, x + 20, 3x", or one label per angle ("3 times it = 3x").
    const labels = l.writes.filter((w) => w.label && !w.given);
    let terms: Array<NonNullable<ReturnType<typeof letterTerm>> & { text: string }> = [];
    const list = labels.find((w) => /^angles?\s*:/i.test(w.text));
    if (list) {
      for (const part of list.text.replace(/^angles?\s*:/i, '').split(',')) {
        const t = letterTerm(part);
        if (!t) return null;
        terms.push({ ...t, text: part.trim() });
      }
    } else {
      for (const w of labels) {
        const m = /=\s*([^=]+)$/.exec(w.text);
        const t = m ? letterTerm(m[1]) : null;
        if (t && /[a-z]/i.test(w.text.split('=')[0])) terms.push({ ...t, text: m![1].trim() });
      }
    }
    if (terms.length !== 3 || new Set(terms.map((t) => t.letter)).size !== 1) return null;
    // The lesson's own equation must agree: the same count of the letter, the same extra.
    const eqs = l.writes.map((w) => sumEquation(w.text)).filter((x): x is NonNullable<typeof x> => !!x);
    const k = terms.reduce((s, t) => s + t.k, 0);
    const extra = terms.reduce((s, t) => add(s, t.extra ?? q(0)), q(0));
    if (!eqs.some((e) => e.letter === terms[0].letter && e.k === k && eq(e.extra, extra))) return null;
    if (!terms.some((t) => t.k === 1 && !t.extra)) return null;
    terms = terms.map((t) => ({ ...t, text: t.text.replace(/\s*°$/, '') }));
    angles = terms.map((t) => ({ parts: t.k, label: t.text, ...(t.extra ? { extra: t.extra } : {}) }));
  }
  if (!angles || angles.length !== 3) return null;
  // Every count and extra is stated in the question.
  const stated = numbersOf(l.given);
  for (const a of angles) {
    if (a.parts > 1 && !has(stated, q(a.parts))) return null;
    if (a.extra && !has(stated, a.extra)) return null;
  }
  // The scene works out the largest angle (the lessons find it on the way to their answer).
  const n = angles.reduce((s, a) => s + a.parts, 0);
  const E = angles.reduce((s, a) => add(s, a.extra ?? q(0)), q(0));
  const one = div(sub(q(180), E), q(n));
  const vals = angles.map((a) => add(mul(one, q(a.parts)), a.extra ?? q(0)));
  const top = vals.reduce((b, v, i) => (cmp(v, vals[b]) > 0 ? i : b), 0);
  if (vals.filter((v) => eq(v, vals[top])).length > 1) return null;
  const scene = buildTriParts({ id: l.id, angles: angles as [TriPartsAngle, TriPartsAngle, TriPartsAngle], result: top, ratio });
  if (!scene) return null;
  return { scene, start, asksResult: /\b(largest|biggest|greatest)\b/i.test(l.given) };
}

// ── Triangles: can three sides close up? ──────────────────────────────────────

const NUM = '(\\d+(?:\\.\\d+)?)';
const TEST_ONE = new RegExp(`^\\s*${NUM}\\s*\\+\\s*${NUM}\\s*=\\s*${NUM}\\s*([<>])\\s*${NUM}\\s*$`);
const SUM = new RegExp(`^\\s*${NUM}\\s*\\+\\s*${NUM}\\s*=\\s*${NUM}\\s*$`);
const COMPARE = new RegExp(`^\\s*${NUM}\\s*([<>])\\s*${NUM}\\s*$`);
const RULE = /shorter|longest/i;

function lengthUnit(text: string): Unit | null {
  const units = new Set<Unit>();
  const re = /\d\s*(mm|cm|m|km)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) units.add(m[1] as Unit);
  return units.size === 1 ? Array.from(units)[0] : null;
}

function reachPlan(l: Lesson): Plan | null {
  if (!/\btriang/i.test(l.given + ' ' + l.beats.map((b) => b.say).join(' '))) return null;
  // The lesson tests whether the sides close up: it states the rule, or says the short sides cannot reach.
  const rule = l.writes.some((w) => RULE.test(w.text) && /longest/i.test(w.text))
    || l.beats.some((bt) => /\b(too short|reach(es)?|meet|close up|lie flat)\b/i.test(bt.say));
  if (!rule) return null;
  const unit = lengthUnit(l.given + ' ' + l.beats[0]?.say);
  if (!unit) return null;
  const ws = l.writes;
  // Each test: a sum of two sides compared with a third, in one line or the sum then the comparison.
  type Test = { sumAt: number; cmpAt: number; a: Q; b: Q; s: Q; sign: string; c: Q };
  const tests: Test[] = [];
  ws.forEach((w, i) => {
    if (!working(w)) return;
    let m = TEST_ONE.exec(w.text);
    if (m) { tests.push({ sumAt: i, cmpAt: i, a: parseNumber(m[1])!, b: parseNumber(m[2])!, s: parseNumber(m[3])!, sign: m[4], c: parseNumber(m[5])! }); return; }
    m = SUM.exec(w.text);
    const next = ws[i + 1];
    const c2 = next && working(next) ? COMPARE.exec(next.text) : null;
    if (m && c2 && eq(parseNumber(c2[1])!, parseNumber(m[3])!)) {
      tests.push({ sumAt: i, cmpAt: i + 1, a: parseNumber(m[1])!, b: parseNumber(m[2])!, s: parseNumber(m[3])!, sign: c2[2], c: parseNumber(c2[3])! });
    }
  });
  // The first beat that tests exactly one set of sides.
  const perBeat = new Map<number, Test[]>();
  for (const t of tests) perBeat.set(ws[t.sumAt].beat, [...(perBeat.get(ws[t.sumAt].beat) ?? []), t]);
  const first = Array.from(perBeat.entries()).sort((x, y) => x[0] - y[0]).find(([, ts]) => ts.length === 1);
  if (!first) return null;
  const t = first[1][0];
  const sumBeat = ws[t.sumAt].beat;
  const reached = ws[t.cmpAt].beat;
  if (!eq(add(t.a, t.b), t.s) || cmp(t.a, t.c) > 0 || cmp(t.b, t.c) > 0) return null;
  if ((t.sign === '<') !== (cmp(t.s, t.c) < 0) || cmp(t.s, t.c) === 0) return null;
  // Nothing else is worked out in the beats the scene covers.
  const covered = ws.filter((w, i) => w.beat >= sumBeat && w.beat <= reached && working(w) && i !== t.sumAt && i !== t.cmpAt);
  if (covered.length > 0) return null;
  // Start where the lesson starts this test: back over beats that only ask, or only state the rule.
  let sb = sumBeat;
  while (sb - 1 >= 1) {
    const prior = ws.filter((w) => w.beat === sb - 1);
    if (prior.some((w) => w.given || (w.label && !RULE.test(w.text)) || working(w))) break;
    sb--;
  }
  const start: At = { beat: sb, op: 0 };
  const stated = statedBefore(l, { beat: sumBeat, op: ws[t.sumAt].op });
  if (![t.a, t.b, t.c].every((v) => has(stated, v))) return null;
  const fraction = [t.a, t.b, t.c].some((v) => v.d !== 1) && /[½¼¾]/.test(l.given);
  const scene = buildReach({ id: l.id, unit, fraction, a: t.a, b: t.b, c: t.c });
  if (!scene) return null;
  return { scene, start, asksResult: false, reached };
}

// ── Angles: two lines crossing, three of the four angles together ─────────────

function crossingThreePlan(l: Lesson): Plan | null {
  if (!/\blines?\b[^.]*\bcross/i.test(l.given + ' ' + l.beats[0]?.say)) return null;
  const m = /three of the (?:4|four) angles add up to (\d+)\s*°?/i.exec(l.given);
  if (!m) return null;
  const three = parseNumber(m[1])!;
  const start = workStarts(l.beats);
  if (!start || !nothingWorkedBefore(l, start)) return null;
  const scene = buildCrossingThree({ id: l.id, three });
  if (!scene) return null;
  const left = sub(q(360), three);
  const next = sub(q(180), left);
  const asks = cmp(next, left) < 0 ? /\bsmallest\b/i : /\b(largest|biggest)\b/i;
  return { scene, start, asksResult: asks.test(l.given) };
}

// ── Angles: the angle next door on a straight line, cut in half ───────────────

function halfNextPlan(l: Lesson): Plan | null {
  const fig = figures(l.beats)[0];
  if (!fig || fig.spec.kind !== 'angles') return null;
  const f: AnglesFigure = fig.spec;
  if (f.layout !== 'onLine' || f.parts.length !== 2) return null;
  const known = parseAngle(f.parts[0].label);
  if (!known || !/\b(half|halve[sd]?|bisect\w*|two equal)\b/i.test(f.parts[1].label)) return null;
  if (!/\b(half|halve[sd]?|bisect\w*|two equal)\b/i.test(l.given)) return null;
  if (!has(numbersOf(l.given), known.value)) return null;
  const start = workStarts(l.beats);
  if (!start || !nothingWorkedBefore(l, start)) return null;
  const scene = buildHalfNext({ id: l.id, known });
  if (!scene) return null;
  return { scene, start, asksResult: /\beach\b/i.test(l.given + ' ' + l.beats[0].say) };
}

// ── Angles: the rest of a full turn round the crossing ────────────────────────

function turnRestPlan(l: Lesson): Plan | null {
  const fig = figures(l.beats)[0];
  if (!fig || fig.spec.kind !== 'angles') return null;
  const f: AnglesFigure = fig.spec;
  if (f.layout !== 'crossing' || f.parts.length !== 4) return null;
  const known = parseAngle(f.parts[0].label);
  if (!known || f.parts.slice(1).some((p) => parseAngle(p.label))) return null;
  if (!/\bother (?:3|three)\b/i.test(l.given) || !/\b(sum|add|total|together)\b/i.test(l.given)) return null;
  if (!has(numbersOf(l.given), known.value)) return null;
  const start = workStarts(l.beats);
  if (!start || !nothingWorkedBefore(l, start)) return null;
  const scene = buildTurnRest({ id: l.id, known });
  if (!scene) return null;
  return { scene, start, asksResult: true };
}

// ── Isosceles, when the given angle is the odd one out ────────────────────────

function isoCasePlan(l: Lesson): Plan | null {
  if (!/\bisosceles\b/i.test(l.given)) return null;
  const at = l.writes.find((w) => w.label && /^(?:case \d+:\s*)?(\d+(?:\.\d+)?)\s*°\s*,\s*\?\s*,\s*\?\s*$/i.test(w.text));
  if (!at) return null;
  const apex = parseAngle(/(\d+(?:\.\d+)?)\s*°/.exec(at.text)![1] + '°');
  if (!apex || !has(numbersOf(l.given), apex.value)) return null;
  const start: At = { beat: at.beat, op: 0 };
  const scene = buildIsoBase({ id: l.id, apex });
  if (!scene) return null;
  return { scene, start, asksResult: false };
}

// ── The area of a triangle from its base and height, on the way to more ───────

function triAreaPlan(l: Lesson): Plan | null {
  if (!/\btriangle\b/i.test(l.given + ' ' + l.beats[0]?.say)) return null;
  const b = /\bbase\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(mm|cm|m|km)\b/i.exec(l.given);
  const h = /\bheight\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(mm|cm|m|km)\b/i.exec(l.given);
  if (!b || !h || b[2] !== h[2]) return null;
  const line = l.writes.find((w) => working(w) && new RegExp(`^\\s*(?:½|1/2)\\s*×\\s*${b[1]}\\s*×\\s*${h[1]}\\s*=`).test(w.text));
  if (!line) return null;
  const start = workStarts(l.beats);
  if (!start || before(line, start) || !nothingWorkedBefore(l, start)) return null;
  const spec: TriangleFigure = { kind: 'triangle', shape: 'scalene', sides: { bc: `${b[1]} ${b[2]}` }, height: `${h[1]} ${h[2]}` };
  const scene = buildGeoScene({ id: l.id, figure: spec, asks: 'area' });
  if (!scene) return null;
  return { scene, start, asksResult: /\barea\b/i.test(l.given) };
}

// ── A later figure the board can draw, after one it cannot ────────────────────

function laterFigurePlan(l: Lesson): Plan | null {
  const figs = figures(l.beats);
  for (let i = 1; i < figs.length; i++) {
    const f = figs[i];
    if (f.spec.kind !== 'angles') continue;
    // Every earlier figure is one the board cannot draw (else the first readers would have tried it).
    if (figs.slice(0, i).some((g) => buildGeoScene({ id: l.id, figure: g.spec, asks: null }))) return null;
    const at: At = { beat: f.beat, op: f.op };
    if (!nothingWorkedBefore(l, at)) return null;
    const scene = buildGeoScene({ id: l.id, figure: f.spec, asks: null });
    if (!scene) continue;
    const stated = statedBefore(l, at);
    for (const m of scene.stage.measures) if (!m.unknown && !m.hidden && m.id !== 'total' && !has(stated, m.value)) return null;
    return { scene, start: at, asksResult: true };
  }
  return null;
}

// ── A line of angles the lesson writes as a sum: "50° + angle QPR + 62° = 180°" ──

function labelSumPlan(l: Lesson): Plan | null {
  const re = /^\s*(\d+(?:\.\d+)?)\s*°\s*\+\s*([a-z][a-z ]*[a-z])\s*(?:\+\s*(\d+(?:\.\d+)?)\s*°)?\s*=\s*(180|90)\s*°\s*$/i;
  const w = l.writes.find((x) => x.label && !x.given && re.test(x.text));
  if (!w) return null;
  const m = re.exec(w.text)!;
  if (/\d/.test(m[2])) return null;
  const at: At = { beat: w.beat, op: w.op };
  if (!nothingWorkedBefore(l, at)) return null;
  const known = [m[1], m[3]].filter((x): x is string => !!x);
  const stated = numbersOf(l.given);
  if (!known.every((k) => has(stated, parseNumber(k)!))) return null;
  const parts = [{ label: `${m[1]}°` }, { label: '?' }, ...(m[3] ? [{ label: `${m[3]}°` }] : [])];
  const spec: AnglesFigure = { kind: 'angles', layout: m[4] === '180' ? 'onLine' : 'inRightAngle', parts };
  const scene = buildGeoScene({ id: l.id, figure: spec, asks: null });
  if (!scene) return null;
  // The scene finds the part in the middle; the lesson goes on to its own answer.
  const reached = beatReaching(l.beats, w.beat, scene.result.value);
  return { scene, start: { beat: w.beat, op: 0 }, asksResult: false, reached };
}

// ── The lesson's own example: "Say the acute angle is 50°", then 180 − 50 = 130 ──

function examplePlan(l: Lesson): Plan | null {
  const re = /^\s*(180|90)\s*°?\s*−\s*(\d+(?:\.\d+)?)\s*°?\s*=\s*(\d+(?:\.\d+)?)\s*°?\s*$/;
  const first = l.writes.find((w) => working(w));
  if (!first || !re.test(first.text)) return null;
  const m = re.exec(first.text)!;
  const total = m[1];
  const n = parseNumber(m[2])!;
  const k = first.beat;
  // The only working line in its beat, with the example's number said just before (or in) it.
  if (l.writes.some((w) => w.beat === k && working(w) && w !== first)) return null;
  const said = [l.beats[k].say, k > 0 ? l.beats[k - 1].say : '', ...l.writes.filter((w) => w.beat === k && w.label).map((w) => w.text)].join(' ');
  // An example the lesson picks: "say it is 50", "try 120", never a number the question states.
  if (!new RegExp(`\\b(say|try|suppose|pick)\\b[^.?!]*?\\b${m[2].replace('.', '\\.')}\\b`, 'i').test(said)) return null;
  if (has(numbersOf(l.given), n)) return null;
  const topic = total === '180' ? /\b(linear pair|straight line|supplement\w*|exterior)\b/i : /\b(complement\w*|right angle|square corner)\b/i;
  const context = [l.given, ...l.beats.slice(0, k + 1).map((b) => b.say)].join(' ');
  if (!topic.test(context)) return null;
  const spec: AnglesFigure = { kind: 'angles', layout: total === '180' ? 'onLine' : 'inRightAngle', parts: [{ label: `${m[2]}°` }, { label: '?' }] };
  const scene = buildGeoScene({ id: l.id, figure: spec, asks: null });
  if (!scene) return null;
  if (resultOf(first.text) === null) return null;
  return { scene, start: { beat: k, op: 0 }, asksResult: false, reached: k };
}

// ── Triangles: an exterior angle, and two far corners that differ by a known amount ──

function exteriorPlan(l: Lesson): Plan | null {
  const e = /exterior angle\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*°/i.exec(l.given);
  const d = /differ by\s*(\d+(?:\.\d+)?)\s*°|(\d+(?:\.\d+)?)\s*°\s*(?:bigger|more|larger)/i.exec(l.given);
  if (!e || !d) return null;
  const start = workStarts(l.beats);
  if (!start || !nothingWorkedBefore(l, start)) return null;
  const scene = buildExterior({ id: l.id, ext: parseNumber(e[1])!, diff: parseNumber(d[1] ?? d[2])! });
  if (!scene) return null;
  return { scene, start, asksResult: /\blargest\b/i.test(l.given) };
}

// ── Triangles: isosceles, its perimeter, and a third side so much longer ──────

function isoPlusPlan(l: Lesson): Plan | null {
  if (!/\bisosceles\b/i.test(l.given)) return null;
  const p = /perimeter\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|km)\b/i.exec(l.given);
  const x = /(?:third|unequal|other) side\s*=\s*(?:the\s*)?equal side\s*\+\s*(\d+(?:\.\d+)?)/i.exec(l.given);
  if (!p || !x) return null;
  const start = workStarts(l.beats);
  if (!start || !nothingWorkedBefore(l, start)) return null;
  const scene = buildIsoPlus({ id: l.id, unit: p[2] as Unit, per: parseNumber(p[1])!, extra: parseNumber(x[1])! });
  if (!scene) return null;
  return { scene, start, asksResult: /\beach (?:equal )?side\s*=\s*\?/i.test(l.given) };
}

// ── Triangles: two angles the lesson has, then the third from 180 ─────────────

function thirdAnglePlan(l: Lesson): Plan | null {
  const rule = l.writes.find((w) => w.label && !w.given && /angles of a triangle add up to 180/i.test(w.text));
  if (!rule) return null;
  const after = l.writes.filter((w) => working(w) && !before(w, { beat: rule.beat, op: rule.op }));
  const s1 = after[0] ? SUM.exec(after[0].text) : null;
  const s2 = after[1] ? /^\s*180\s*−\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)\s*$/.exec(after[1].text) : null;
  if (!s1 || !s2 || after[0].beat !== after[1].beat || !eq(parseNumber(s1[3])!, parseNumber(s2[1])!)) return null;
  const a = parseNumber(s1[1])!;
  const b = parseNumber(s1[2])!;
  // Each angle is stated by the question or worked out by the lesson before the scene starts.
  const known = [...numbersOf(l.given)];
  for (const w of l.writes) if (working(w) && before(w, { beat: rule.beat, op: rule.op })) { const r = resultOf(w.text); if (r) known.push(r); }
  if (!has(known, a) || !has(known, b)) return null;
  const spec: TriangleFigure = { kind: 'triangle', shape: 'scalene', angles: { a: `${s1[1]}°`, b: `${s1[2]}°`, c: '?' } };
  const scene = buildGeoScene({ id: l.id, figure: spec, asks: null });
  if (!scene) return null;
  return { scene, start: { beat: rule.beat, op: rule.op }, asksResult: false, reached: after[1].beat };
}
