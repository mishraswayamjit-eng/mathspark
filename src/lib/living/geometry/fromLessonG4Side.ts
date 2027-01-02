/**
 * Grade 4 only: a side of a triangle back from the perimeter the question states, when the lesson
 * works it one of the two Grade 4 ways (./buildG4SideBack.ts):
 *   - an isosceles triangle and the side that is different: the lesson writes "P − b = 2e", then
 *     "2e ÷ 2 = e";
 *   - two sides given: the lesson writes "x + y = s", then "P − s = t".
 * Both of the lesson's lines must be on its board, in that order, by the beat it answers in (the
 * mental-maths lines it writes between them, "36 − 20 = 16", are its own working of the same
 * sum). The scene ends on the keyed answer. Every number on the stage is one the question states.
 * And a rectangle's other side back from the area the question states (./buildG4RectBack.ts): the
 * lesson writes "A ÷ K = x" by the beat it answers in, and x is the keyed answer.
 * Tried only after every other reader (and the rows that go on) has refused, and only with the
 * Grade 4 gate (`accept`), so no Grade 5 scene and no scene served before changes.
 */

import type { RectangleFigure, TriangleFigure } from '@/lib/figures/types';
import type { TeachBeat } from '@/lib/teach/types';
import { eq, q, type Q } from '../build/rational';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import type { LessonAccept } from '../registry';
import { buildG4RectBack } from './buildG4RectBack';
import { buildG4SideBack, type G4SideBackInput } from './buildG4SideBack';
import { geometryProblems } from './checks';
import { figureFirst, isGrade4Reader, polygonAsTriangle } from './fromLessonG4';
import { readRow } from './fromLessonG4Then';
import { firstFigure, numbersOf, workStarts } from './lessonRead';
import { isMystery, keyedNumber, parseLength } from './numbers';
import type { GeoScene } from './types';

type Length = NonNullable<ReturnType<typeof parseLength>>;

const PERIMETER = /perimeter\s*(?:of|=|is|:)?\s*(\d[\d,]*(?:\.\d+)?\s*(?:mm|cm|m|km))\b/gi;

/** The one perimeter the question states (every mention agrees), or null. */
function statedPerimeter(text: string): Length | null {
  const found: Length[] = [];
  for (const m of Array.from(text.matchAll(PERIMETER))) {
    const v = parseLength(m[1]);
    if (!v) return null;
    found.push(v);
  }
  if (found.length === 0 || found.some((f) => !eq(f.value, found[0].value) || f.unit !== found[0].unit)) return null;
  return found[0];
}

type Row = NonNullable<ReturnType<typeof readRow>>;

export function g4SideFromPerimeter(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  accept?: LessonAccept<GeoScene>,
): LivingLesson<GeoScene> | null {
  if (!accept || !isGrade4Reader(questionId)) return null;
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start || !figureFirst(beats, fig)) return null;
  const spec: TriangleFigure | null = fig.spec.kind === 'polygon' ? polygonAsTriangle(fig.spec) : fig.spec.kind === 'triangle' ? fig.spec : null;
  if (!spec || spec.angles || spec.height !== undefined || !spec.sides) return null;

  const given = beats.flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' && o.tone === 'given' ? [o.text] : [])));
  if (given.length === 0) return null;
  const stated = given.join(' \n ');
  const statedNumbers = numbersOf(stated);
  const P = statedPerimeter(stated);
  if (!P) return null;

  const raw = [spec.sides.ab, spec.sides.bc, spec.sides.ca];
  const open = raw.map((l) => !l || isMystery(l));
  const lens = raw.map((l, i) => (open[i] ? null : parseLength(l)));
  if (lens.some((l, i) => !open[i] && !l)) return null;
  const known = lens.flatMap((l) => (l ? [l] : []));
  if (known.some((l) => l.unit !== P.unit || !statedNumbers.some((v) => eq(v, l.value)))) return null;

  // The lesson's own lines, in order, up to the beat it answers in.
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const rows: Row[] = [];
  for (const b of beats.slice(0, answered + 1)) {
    for (const o of b.board ?? []) {
      if (o.op !== 'write' || o.tone === 'given' || o.label) continue;
      const r = readRow(o.text);
      if (r) rows.push(r);
    }
  }
  const at = (want: (r: Row) => boolean, after: number) => rows.findIndex((r, i) => i > after && want(r));

  let input: G4SideBackInput | null = null;
  if (known.length === 1 && lens[1] && open[0] && open[2] && spec.shape === 'isosceles' && /\bisosceles\b|\bequal\b/i.test(stated)) {
    const b = lens[1].value;
    const i1 = at((r) => r.op === '−' && eq(r.a, P.value) && eq(r.b, b), -1);
    if (i1 < 0) return null;
    const two = rows[i1].c;
    const i2 = at((r) => r.op === '÷' && eq(r.a, two) && eq(r.b, q(2)), i1);
    if (i2 < 0) return null;
    input = { id: questionId, unit: P.unit, fraction: P.fraction || lens[1].fraction, per: P.value, way: 'equalSides', base: b };
  } else if (known.length === 2) {
    const [x, y] = known;
    const i1 = at((r) => r.op === '+' && ((eq(r.a, x.value) && eq(r.b, y.value)) || (eq(r.a, y.value) && eq(r.b, x.value))), -1);
    if (i1 < 0) return null;
    const s = rows[i1].c;
    const i2 = at((r) => r.op === '−' && eq(r.a, P.value) && eq(r.b, s), i1);
    if (i2 < 0) return null;
    input = { id: questionId, unit: P.unit, fraction: P.fraction || x.fraction || y.fraction, per: P.value, way: 'thirdSide', known: [rows[i1].a, rows[i1].b] as [Q, Q] };
  }
  if (!input) return null;
  const scene = buildG4SideBack(input);
  if (!scene || geometryProblems(scene).length > 0) return null;
  // The lesson's lines say what the scene works out, and it ends on the keyed answer.
  const keyed = keyedNumber(correctOptionText, 'length', P.unit);
  if (!keyed || !eq(keyed, scene.result.value)) return null;
  const lesson = assembleLesson(beats, scene, start);
  return accept(lesson) ? lesson : null;
}

const AREA = /area\s*(?:of|=|is|:)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:sq\.?\s*(mm|cm|m|km)\b|(mm|cm|m|km)\s*²)/gi;

/** The one area the question states (every mention agrees), or null. */
function statedArea(text: string): Length | null {
  const found: Length[] = [];
  for (const m of Array.from(text.matchAll(AREA))) {
    const v = parseLength(`${m[1]} ${m[2] ?? m[3]}`);
    if (!v) return null;
    found.push(v);
  }
  if (found.length === 0 || found.some((f) => !eq(f.value, found[0].value) || f.unit !== found[0].unit)) return null;
  return found[0];
}

export function g4RectSideFromArea(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  accept?: LessonAccept<GeoScene>,
): LivingLesson<GeoScene> | null {
  if (!accept || !isGrade4Reader(questionId)) return null;
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start || fig.spec.kind !== 'rectangle' || !figureFirst(beats, fig)) return null;
  const f: RectangleFigure = fig.spec;
  if (f.square) return null;
  const given = beats.flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' && o.tone === 'given' ? [o.text] : [])));
  if (given.length === 0) return null;
  const stated = given.join(' \n ');
  const A = statedArea([stated, f.inside ? `area ${f.inside.replace(/^\s*area\s*=?\s*/i, '')}` : ''].join(' \n '));
  if (!A || /\bperimeter\b/i.test(stated)) return null;
  const L = isMystery(f.length) ? null : parseLength(f.length);
  const B = isMystery(f.breadth) ? null : parseLength(f.breadth);
  if ((f.length && !L && !isMystery(f.length)) || (f.breadth && !B && !isMystery(f.breadth))) return null;
  const K = L ?? B;
  if (!K || (L && B) || K.unit !== A.unit) return null;
  const knownIs = L ? 'length' : 'breadth';
  const statedNumbers = numbersOf(stated);
  if (![A.value, K.value].every((v) => statedNumbers.some((w) => eq(v, w)))) return null;
  // The lesson's own line, by the beat it answers in.
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const writes = beats.slice(0, answered + 1).flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' && o.tone !== 'given' && !o.label ? [o.text] : [])));
  const other = writes.map(readRow).find((r) => r && r.op === '÷' && eq(r.a, A.value) && eq(r.b, K.value));
  if (!other) return null;
  const scene = buildG4RectBack({ id: questionId, unit: A.unit, fraction: A.fraction || K.fraction, area: A.value, known: K.value, knownIs });
  if (!scene || geometryProblems(scene).length > 0 || !eq(scene.result.value, other.c)) return null;
  const keyed = keyedNumber(correctOptionText, 'length', A.unit);
  if (!keyed || !eq(keyed, scene.result.value)) return null;
  const lesson = assembleLesson(beats, scene, start);
  return accept(lesson) ? lesson : null;
}
