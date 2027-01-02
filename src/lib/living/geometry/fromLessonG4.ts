/**
 * Grade 4 lessons on the geometry board (design/living-maths/G4-PLAN.md, Phase 2, agent A).
 *
 * Grade 4 lessons were written for 9-year-olds and draw their own pictures: a triangle or a
 * rectangle as a general polygon (corners on a grid, a label per corner and per edge), and
 * circles. The Grade 5 readers (./fromLesson.ts and the rounds after it) read only the board's
 * own triangle, rectangle and angle figures. This reader is tried last, only for a question none
 * of them serves, so every scene Grade 5 is served stays exactly as it was.
 *
 *   1. A polygon the lesson draws that IS a triangle (three corners) or a rectangle (four square
 *      corners) is read as the board's own triangle or rectangle figure: the same labels on the
 *      same corners and sides, nothing added. The Grade 5 readers then read the lesson as they
 *      always do, with every one of their rules (the numbers on the stage are stated, nothing is
 *      worked out before the figure, the keyed answer or the lesson's own ending). The Living
 *      lesson keeps the lesson's own beats (its polygon, not the figure it was read as).
 *   2. Newer readers for Grade 4 shapes (./fromLessonG4More.ts): the circle stage, and angle
 *      facts written the Grade 4 way.
 *
 * Every scene still passes every truth rule (./checks.ts). Nothing here grades, scores or saves,
 * and nothing calls a model.
 */

import type { AnglesFigure, FigureSpec, PolygonFigure, RectangleFigure, TriangleFigure } from '@/lib/figures/types';
import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { cmp, eq, q, sub } from '../build/rational';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { isMovedToGrade4 } from '../movedToGrade4';
import { buildGeoScene } from './build';
import { buildTriPerimeter } from './buildMore';
import { buildCircleScene, type CircleInput } from './buildG4Circle';
import { geometryProblems } from './checks';
import { beatReaching, firstFigure, numbersOf, workStarts } from './lessonRead';
import { isMystery, keyedNumber, parseAngle, parseLength } from './numbers';
import type { GeoScene } from './types';
import type { LessonAccept } from '../registry';

/** The Grade 5 readers, in their order (./fromLesson.ts passes them in, so the files do not import each other in a ring). */
export type GeoReader = (questionId: string, beats: TeachBeat[], correctOptionText: string) => LivingLesson<GeoScene> | null;

type Pt = [number, number];

const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

/** A polygon with exactly three corners, read as the board's triangle (A on top, B bottom left, C bottom right). */
export function polygonAsTriangle(f: PolygonFigure): TriangleFigure | null {
  if (f.points.length !== 3 || (f.dashed && f.dashed.length > 0)) return null;
  const pts = f.points.map((p) => [Number(p[0]), Number(p[1])] as Pt);
  if (pts.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) return null;
  // A real triangle: the three corners are not on one line.
  const cross = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]);
  if (Math.abs(cross) < 1e-6) return null;
  const rights = f.rightAngles ?? [];
  if (rights.length > 1 || rights.some((r) => r < 0 || r > 2)) return null;
  let a: number;
  let b: number;
  let c: number;
  if (rights.length === 1) {
    // The board's right-angled triangle has its square corner at B.
    b = rights[0];
    const others = [0, 1, 2].filter((i) => i !== b);
    // A is the one above (smaller y; y runs down), C the other.
    [a, c] = pts[others[0]][1] <= pts[others[1]][1] ? [others[0], others[1]] : [others[1], others[0]];
  } else {
    // A is the corner on its own (the top of an upright triangle), B and C the other two, left to right.
    const ys = pts.map((p) => p[1]);
    const odd = [0, 1, 2].find((i) => [0, 1, 2].filter((j) => j !== i).every((j) => close(ys[j], ys[[0, 1, 2].find((k) => k !== i && k !== j)!])) && !close(ys[i], ys[(i + 1) % 3]));
    a = odd ?? ys.indexOf(Math.min(...ys));
    const rest = [0, 1, 2].filter((i) => i !== a);
    [b, c] = pts[rest[0]][0] <= pts[rest[1]][0] ? [rest[0], rest[1]] : [rest[1], rest[0]];
  }
  const corner = (i: number) => clean(f.corners?.[i]);
  // Edge i runs from corner i to corner i + 1.
  const edge = (i: number, j: number) => {
    if ((i + 1) % 3 === j) return clean(f.edges?.[i]);
    if ((j + 1) % 3 === i) return clean(f.edges?.[j]);
    return undefined;
  };
  const len = (i: number, j: number) => Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
  const ab = len(a, b);
  const ac = len(a, c);
  const bc = len(b, c);
  const near = (x: number, y: number) => Math.abs(x - y) <= 0.02 * Math.max(x, y);
  let shape: TriangleFigure['shape'] = 'scalene';
  if (rights.length === 1) shape = 'right';
  else if (near(ab, ac) && near(ab, bc)) shape = 'equilateral';
  else if (near(ab, ac)) shape = 'isosceles';
  const angles = pick({ a: corner(a), b: corner(b), c: corner(c) });
  const sides = pick({ ab: edge(a, b), bc: edge(b, c), ca: edge(c, a) });
  const out: TriangleFigure = { kind: 'triangle', shape };
  if (angles) out.angles = angles;
  if (sides) out.sides = sides;
  if (f.note) out.note = f.note;
  return out;
}

/** A polygon with four square corners and straight sides along the grid, read as the board's rectangle. */
export function polygonAsRectangle(f: PolygonFigure, squareSaid: boolean): RectangleFigure | null {
  if (f.points.length !== 4 || (f.dashed && f.dashed.length > 0)) return null;
  if (f.corners && f.corners.some((x) => clean(x) !== undefined)) return null;
  const pts = f.points.map((p) => [Number(p[0]), Number(p[1])] as Pt);
  // Every side runs across or down the grid, and they take turns (a rectangle, corners in order).
  const across = (i: number) => close(pts[i][1], pts[(i + 1) % 4][1]) && !close(pts[i][0], pts[(i + 1) % 4][0]);
  const down = (i: number) => close(pts[i][0], pts[(i + 1) % 4][0]) && !close(pts[i][1], pts[(i + 1) % 4][1]);
  const firstAcross = across(0) && down(1) && across(2) && down(3);
  const firstDown = down(0) && across(1) && down(2) && across(3);
  if (!firstAcross && !firstDown) return null;
  const labels = [0, 1, 2, 3].map((i) => clean(f.edges?.[i]));
  const acrossIdx = firstAcross ? [0, 2] : [1, 3];
  const downIdx = firstAcross ? [1, 3] : [0, 2];
  // Opposite sides are equal: two labels on opposite sides must say the same.
  const one = (idx: number[]) => {
    const ls = idx.map((i) => labels[i]).filter((l): l is string => l !== undefined);
    if (ls.length === 2 && ls[0] !== ls[1]) return null;
    return { label: ls[0] };
  };
  const top = one(acrossIdx);
  const side = one(downIdx);
  if (!top || !side) return null;
  const w = Math.abs(pts[acrossIdx[0]][0] - pts[(acrossIdx[0] + 1) % 4][0]);
  const h = Math.abs(pts[downIdx[0]][1] - pts[(downIdx[0] + 1) % 4][1]);
  // A square only when it is drawn as one and the question says so.
  const square = squareSaid && Math.abs(w - h) <= 0.02 * Math.max(w, h);
  if (square) {
    if (top.label && side.label && top.label !== side.label) return null;
    const lab = top.label ?? side.label;
    const out: RectangleFigure = { kind: 'rectangle', square: true };
    if (lab) out.length = lab;
    if (f.note) out.note = f.note;
    return out;
  }
  // The board draws the length along the top: the longer drawn side is the length.
  const [lengthLab, breadthLab] = w >= h ? [top.label, side.label] : [side.label, top.label];
  const out: RectangleFigure = { kind: 'rectangle' };
  if (lengthLab) out.length = lengthLab;
  if (breadthLab) out.breadth = breadthLab;
  if (f.note) out.note = f.note;
  return out;
}

/**
 * Angles written the Grade 4 way, read as the board's angles on a line or in a square corner:
 *   - one angle on its own, and the question asks for its complement or its supplement: the angle
 *     with the part that makes up the square corner (or the straight line), whichever the lesson
 *     works out first. The scene finds that part and hands back to the lesson for the rest;
 *   - a part named in words ("angle"), the only part without a number: that part is the mystery.
 * Nothing else is added: the angle the question states keeps its label.
 */
export function anglesAsAsked(f: AnglesFigure, given: string, beats: TeachBeat[]): AnglesFigure | null {
  const word = (l: string | undefined) => !!l && !/\d/.test(l) && /^[a-z][a-z ]{0,14}$/i.test(l.trim()) && !isMystery(l);
  if ((f.layout === 'onLine' || f.layout === 'inRightAngle') && f.parts.length >= 2) {
    const words = f.parts.filter((p) => word(p.label));
    if (words.length !== 1 || f.parts.some((p) => isMystery(p.label))) return null;
    return { ...f, parts: f.parts.map((p) => (word(p.label) ? { ...p, label: '?' } : p)) };
  }
  if (f.layout !== 'single' || f.parts.length !== 1) return null;
  const a = parseAngle(f.parts[0].label);
  if (!a) return null;
  const comp = /\bcomplement(ary)?\b/i.test(given);
  const supp = /\bsupplement(ary)?\b/i.test(given);
  if (!comp && !supp) return null;
  const totals: Array<90 | 180> = [];
  if (comp && cmp(a.value, q(90)) < 0) totals.push(90);
  if (supp && cmp(a.value, q(180)) < 0) totals.push(180);
  // The one the lesson works out first.
  let best: { total: 90 | 180; at: number } | null = null;
  for (const t of totals) {
    const at = beatReaching(beats, 0, sub(q(t), a.value));
    if (at >= 0 && (!best || at < best.at)) best = { total: t, at };
  }
  if (!best) return null;
  return { ...f, layout: best.total === 90 ? 'inRightAngle' : 'onLine', parts: [{ ...f.parts[0] }, { label: '?' }] };
}

function clean(label: string | null | undefined): string | undefined {
  if (label === null || label === undefined) return undefined;
  const t = String(label).trim();
  return t === '' ? undefined : t;
}

function pick<T extends Record<string, string | undefined>>(o: T): T | undefined {
  const entries = Object.entries(o).filter(([, v]) => v !== undefined);
  return entries.length > 0 ? (Object.fromEntries(entries) as T) : undefined;
}

/**
 * The lesson with its first figure read as the board's own (a polygon as a triangle or rectangle,
 * an angle as the part of a square corner or a straight line the question asks for), or null.
 */
function readFirstPolygon(beats: TeachBeat[]): { beats: TeachBeat[]; swap: Map<object, object> } | null {
  for (let b = 0; b < beats.length; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i];
      if (o.op !== 'figure') continue;
      const given = beats.flatMap((bt) => (bt.board ?? []).filter((x) => x.op === 'write' && x.tone === 'given').map((x) => (x as { text: string }).text)).join(' ');
      let spec: FigureSpec | null = null;
      if (o.spec.kind === 'polygon') {
        const squareSaid = /\bsquare\b/i.test(given + ' ' + beats[0].say);
        spec = polygonAsTriangle(o.spec) ?? polygonAsRectangle(o.spec, squareSaid);
      } else if (o.spec.kind === 'angles') spec = anglesAsAsked(o.spec, given, beats);
      if (!spec) return null;
      const op: BoardOp = { op: 'figure', id: o.id, spec };
      const beat: TeachBeat = { ...beats[b], board: ops.map((x, k) => (k === i ? op : x)) };
      const swap = new Map<object, object>([[op, o], [beat, beats[b]]]);
      return { beats: beats.map((x, k) => (k === b ? beat : x)), swap };
    }
  }
  return null;
}

/** The Living lesson with the lesson's own beats and board back in place of the ones read. */
function restore(lesson: LivingLesson<GeoScene>, swap: Map<object, object>): LivingLesson<GeoScene> {
  const back = <T extends object>(x: T): T => (swap.get(x) as T | undefined) ?? x;
  return { ...lesson, intro: lesson.intro.map(back), after: lesson.after.map(back), solvedOps: lesson.solvedOps.map(back) };
}

/**
 * Grade 5 must not change (design/living-maths/G4-PLAN.md): a board sees only the Grade 5
 * chapter a Grade 4 topic borrows, never the grade, so this reader keeps to questions whose id
 * does not name Grade 5. Every Grade 5 bank id names it ("G5" or "grade5") and no Grade 4 id
 * does, except the Grade 5 questions moved down to Grade 4, which keep their ids and are on the
 * moved list (../movedToGrade4.ts); src/lib/__tests__/livingGeometryG4.test.ts holds both banks
 * to that.
 */
const NAMES_GRADE_5 = /G5|grade5/i;

export function isGrade4Reader(questionId: string): boolean {
  return !NAMES_GRADE_5.test(questionId) || isMovedToGrade4(questionId);
}

/**
 * The Grade 4 reader: tried after every Grade 5 reader has refused the lesson as it stands.
 * `readers` are the Grade 5 readers, in order.
 */
export function g4FromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  readers: GeoReader[],
  accept?: LessonAccept<GeoScene>,
): LivingLesson<GeoScene> | null {
  if (!isGrade4Reader(questionId)) return null;
  // `accept` (Grade 4, from the registry): pass over a lesson it refuses and try the next way.
  const ok = (l: LivingLesson<GeoScene> | null): LivingLesson<GeoScene> | null => (l && (!accept || accept(l)) ? l : null);
  const read = readFirstPolygon(beats);
  if (read) {
    for (const r of readers) {
      const lesson = r(questionId, read.beats, correctOptionText);
      const back = lesson ? ok(restore(lesson, read.swap)) : null;
      if (back) return back;
    }
  }
  const first = rectFirstStep(questionId, read ? read.beats : beats);
  const firstBack = first ? ok(read ? restore(first, read.swap) : first) : null;
  if (firstBack) return firstBack;
  return ok(circleFromLesson(questionId, beats, correctOptionText));
}

/**
 * Every lesson the readers above would make for this question, in the order they are tried (the
 * Grade 5 readers on the lesson as written, then on its first figure read as the board's own, the
 * rectangle's first step, the circle stage, the triangle's first step), each made only when asked for. ./fromLessonG4Then.ts goes
 * on from these when the Grade 4 gate refuses them all.
 */
export function g4Candidates(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  readers: GeoReader[],
): Array<() => LivingLesson<GeoScene> | null> {
  const out: Array<() => LivingLesson<GeoScene> | null> = readers.map((r) => () => r(questionId, beats, correctOptionText));
  let read: ReturnType<typeof readFirstPolygon> | undefined;
  const readOnce = () => (read === undefined ? (read = readFirstPolygon(beats)) : read);
  for (const r of readers) {
    out.push(() => {
      const rd = readOnce();
      const lesson = rd ? r(questionId, rd.beats, correctOptionText) : null;
      return lesson && rd ? restore(lesson, rd.swap) : null;
    });
  }
  out.push(() => {
    const rd = readOnce();
    const first = rectFirstStep(questionId, rd ? rd.beats : beats);
    return first && rd ? restore(first, rd.swap) : first;
  });
  out.push(() => circleFromLesson(questionId, beats, correctOptionText));
  out.push(() => triFirstStep(questionId, beats));
  return out;
}

/** No working before the lesson's first figure, and its answer comes after it. */
export function figureFirst(beats: TeachBeat[], fig: { beat: number; op: number }): boolean {
  const answered = answeredAt(beats);
  if (answered >= 0 && answered <= fig.beat) return false;
  for (let b = 0; b <= fig.beat; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length && (b < fig.beat || i < fig.op); i++) {
      const o = ops[i];
      if (o.op === 'write' && o.tone !== 'given' && !o.label && !o.text.includes('?')) return false;
    }
  }
  return true;
}

/**
 * A rectangle (or square) whose question goes on past its area or perimeter (a cost, a wire bent
 * again, posts round a field, a square with the same perimeter): the scene works out whichever of
 * the two the lesson works out first, and hands back to the lesson where it writes that value.
 */
function rectFirstStep(questionId: string, beats: TeachBeat[]): LivingLesson<GeoScene> | null {
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start || fig.spec.kind !== 'rectangle' || !figureFirst(beats, fig)) return null;
  const given: string[] = [];
  for (const b of beats) for (const o of b.board ?? []) if (o.op === 'write' && o.tone === 'given') given.push(o.text);
  if (given.length === 0) return null;
  const statedNumbers = numbersOf(given.join(' \n '));
  const answered = answeredAt(beats);
  let best: { scene: GeoScene; reached: number } | null = null;
  for (const asks of ['perimeter', 'area'] as const) {
    const scene = buildGeoScene({ id: questionId, figure: fig.spec, asks });
    if (!scene || geometryProblems(scene).length > 0) continue;
    if (scene.stage.measures.some((m) => !m.unknown && !m.hidden && !statedNumbers.some((v) => eq(v, m.value)))) continue;
    const reached = beatReaching(beats, fig.beat, scene.result.value);
    if (reached < 0 || reached >= beats.length - 1 || (answered >= 0 && reached >= answered)) continue;
    if (!best || reached < best.reached) best = { scene, reached };
  }
  return best ? assembleLesson(beats, best.scene, start, best.reached) : null;
}

/**
 * A triangle whose question goes on past its perimeter (a square with the same perimeter): the
 * scene walks round the triangle the question draws and hands back where the lesson writes that
 * perimeter. Every side on the stage is one the question states, the question does not state the
 * perimeter itself, and the lesson works it out before it answers. Tried only by
 * ./fromLessonG4Then.ts, which goes on from it or drops it.
 */
function triFirstStep(questionId: string, beats: TeachBeat[]): LivingLesson<GeoScene> | null {
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start || fig.spec.kind !== 'triangle' || !figureFirst(beats, fig)) return null;
  const f: TriangleFigure = fig.spec;
  if (f.angles || f.height !== undefined || !f.sides) return null;
  const shape = f.shape === 'equilateral' || f.shape === 'isosceles' || f.shape === 'scalene' ? f.shape : null;
  if (!shape) return null;
  const [ab, bc, ca] = [f.sides.ab, f.sides.bc, f.sides.ca].map((s) => (s ? parseLength(s) : null));
  if ((f.sides.ab && !ab) || (f.sides.bc && !bc) || (f.sides.ca && !ca) || !bc) return null;
  let sides: [NonNullable<typeof bc>, NonNullable<typeof bc>, NonNullable<typeof bc>];
  let unwritten: number[] = [];
  if (shape === 'isosceles' && (!ab || !ca)) {
    const e = ab ?? ca;
    if (!e) return null;
    sides = [e, bc, e];
    unwritten = [ab ? 2 : 0];
  } else {
    if (!ab || !ca) return null;
    sides = [ab, bc, ca];
  }
  if (sides.some((s) => s.unit !== sides[0].unit)) return null;
  const given: string[] = [];
  for (const b of beats) for (const o of b.board ?? []) if (o.op === 'write' && o.tone === 'given') given.push(o.text);
  if (given.length === 0) return null;
  const statedNumbers = numbersOf(given.join(' \n '));
  const scene = buildTriPerimeter({
    id: questionId, unit: sides[0].unit, fraction: sides.some((s) => s.fraction), shape,
    sides: [sides[0].value, sides[1].value, sides[2].value], unwritten,
  });
  if (!scene || geometryProblems(scene).length > 0) return null;
  if (statedNumbers.some((v) => eq(v, scene.result.value))) return null;
  if (scene.stage.measures.some((m) => !m.unknown && !m.hidden && !statedNumbers.some((v) => eq(v, m.value)))) return null;
  const answered = answeredAt(beats);
  const reached = beatReaching(beats, fig.beat, scene.result.value);
  if (reached < 0 || reached >= beats.length - 1 || (answered >= 0 && reached >= answered)) return null;
  return assembleLesson(beats, scene, start, reached);
}

// ── The circle stage ──────────────────────────────────────────────────────────

const ASKED = /\b(radius|diameter|circumference|area)\s*=\s*\?/i;
const GIVEN_C = /\bcircumference\s*(?:=|:|is)?\s*([\d.,]+)\s*(mm|cm|m|km)\b/i;

/**
 * A Grade 4 circle lesson: its first figure is a circle with its radius or diameter labelled (or,
 * for the way back, a circumference the question states). The same rules as the other readers: the
 * lesson works before it answers, nothing is worked out before its figure, every number on the stage
 * is one the question states, and the scene ends on the keyed answer or hands back to the lesson
 * where the lesson itself writes the scene's value.
 */
function circleFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<GeoScene> | null {
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start || fig.spec.kind !== 'circle') return null;
  const spec = fig.spec;
  const answered = answeredAt(beats);
  if (answered >= 0 && answered <= fig.beat) return null;
  for (let b = 0; b <= fig.beat; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length && (b < fig.beat || i < fig.op); i++) {
      const o = ops[i];
      if (o.op === 'write' && o.tone !== 'given' && !o.label && !o.text.includes('?')) return null;
    }
  }
  const given: string[] = [];
  for (const b of beats) for (const o of b.board ?? []) if (o.op === 'write' && o.tone === 'given') given.push(o.text);
  if (given.length === 0) return null;
  const stated = given.join(' \n ');

  // What the circle gives.
  const radius = isMystery(spec.radius) ? null : parseLength(spec.radius);
  const diameter = isMystery(spec.diameter) ? null : parseLength(spec.diameter);
  if ((spec.radius && !radius && !isMystery(spec.radius)) || (spec.diameter && !diameter && !isMystery(spec.diameter))) return null;
  const cMatch = GIVEN_C.exec(stated);
  const circumference = cMatch ? parseLength(`${cMatch[1]} ${cMatch[2]}`) : null;
  const known = [radius, diameter, circumference].filter(Boolean).length;
  if (known !== 1) return null;
  // Pi is 22/7 only where the lesson says so (a circumference or an area needs it).
  const usesPi = /22\s*\/\s*7/.test(beats.map((b) => [b.say, ...(b.board ?? []).flatMap((o) => (o.op === 'write' ? [o.text] : []))].join(' ')).join(' '));

  // What it asks: "Radius = ?" in the question, else the circle's own mystery label.
  const askedWord = ASKED.exec(stated)?.[1].toLowerCase() ?? (isMystery(spec.radius) ? 'radius' : isMystery(spec.diameter) ? 'diameter' : null);
  // The lesson's own words up to its answer (for a question that asks something else).
  const until = answered >= 0 ? answered : beats.length - 1;
  const words = beats.slice(0, until + 1).flatMap((b) => [b.say, ...(b.board ?? []).flatMap((o) => (o.op === 'write' ? [o.text] : []))]).join(' \n ');
  let want = askedWord;
  let handBackOnly = false;
  if (!want) {
    want = /circumference/i.test(words) ? 'circumference' : /\bdiameter/i.test(words) ? 'diameter' : null;
    handBackOnly = true;
  }
  if (!want) return null;

  let input: CircleInput | null = null;
  const ask = (ASKED.exec(stated)?.[0] ?? '?').replace(/^\w/, (ch) => ch.toUpperCase());
  if (circumference) {
    if (want === 'radius' || want === 'diameter') input = { id: questionId, kind: 'circleBack', circumference, backTo: want, ask };
    // The area from the circumference: the scene goes back to the radius and hands back to the
    // lesson where it writes the radius; the lesson works the area itself.
    else if (want === 'area') { input = { id: questionId, kind: 'circleBack', circumference, backTo: 'radius', ask: '?' }; handBackOnly = true; }
  } else if (want === 'diameter' && radius) input = { id: questionId, kind: 'circleDia', radius, ask };
  else if (want === 'radius' && diameter) input = { id: questionId, kind: 'circleRad', diameter, ask };
  else if (want === 'circumference') input = { id: questionId, kind: 'circleRim', ...(radius ? { radius } : {}), ...(diameter ? { diameter } : {}), ask };
  else if (want === 'area') input = { id: questionId, kind: 'circleArea', ...(radius ? { radius } : {}), ...(diameter ? { diameter } : {}), ask };
  if (!input) return null;
  if ((input.kind === 'circleRim' || input.kind === 'circleArea' || input.kind === 'circleBack') && !usesPi) return null;

  const scene = buildCircleScene(input);
  if (!scene || geometryProblems(scene).length > 0) return null;
  const statedNumbers = numbersOf(stated);
  for (const m of scene.stage.measures) {
    if (m.unknown || m.hidden) continue;
    if (!statedNumbers.some((v) => eq(v, m.value))) return null;
  }
  // Back to the radius for an area: only along the lesson's own route, every line of it one the
  // lesson writes before its answer.
  if (circumference && want === 'area') {
    const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
    const written = new Set(beats.slice(0, until + 1).flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' ? [norm(o.text)] : []))));
    if (scene.lines.some((ln) => ln.work?.kind === 'calc' && !written.has(norm(ln.work.text)))) return null;
  }
  const value = scene.result.value;
  const keyed = keyedNumber(correctOptionText, scene.result.family, scene.result.unit);
  if (keyed && eq(keyed, value) && !handBackOnly) return assembleLesson(beats, scene, start);
  const reached = beatReaching(beats, fig.beat, value);
  if (reached < 0 || reached >= beats.length - 1) return null;
  if (answered >= 0 && reached > answered) return null;
  return assembleLesson(beats, scene, start, reached);
}
