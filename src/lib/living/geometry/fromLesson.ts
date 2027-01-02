/**
 * The geometry board ('geometry'): Living Maths for Grade 5 area, angles and triangles.
 *
 * The lesson (written and checked offline) supplies the figure and the story; the
 * generator (./build.ts) draws the stage from the figure's labels and works out the moves.
 * A Living lesson has the usual three parts (src/lib/living/lessonParts.ts): the lesson's
 * own beats before its working starts (intro), the twin-stage scene, and, when the question
 * asks for more than the scene works out (tiles, cost, "and what kind of triangle?"), the
 * lesson's own beats from where it reaches the scene's value (after).
 *
 * Used only when every one of these holds:
 *   - the lesson's first figure is one the board can draw (angles on a line or in a right
 *     angle, a triangle with two angles, a rectangle or square, a triangle with a base and
 *     height or a right-angled triangle), every label is one number in one unit, and each
 *     of those numbers is in the question as the lesson states it;
 *   - the lesson works before it answers: its answer is written after the figure (a lesson
 *     that answers first gets no scene), and no working is written before the figure;
 *   - for a shape, the question says what it wants (area or perimeter);
 *   - the scene agrees with the answer: the keyed answer is exactly the scene's value in the
 *     right unit, or the lesson itself writes the scene's value and its own remaining beats
 *     (checked offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (./checks.ts).
 * Otherwise the newer kinds of scene get a turn (./fromLessonMore.ts: isosceles angles, equal
 * parts of a turn, crossing lines, perimeters), and failing those the ordinary lesson plays.
 * Clock and compass questions always do. Nothing here grades, scores or saves, and nothing
 * calls a model.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { eq } from '../build/rational';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { buildGeoScene } from './build';
import { geometryProblems } from './checks';
import { g4FromLesson, type GeoReader } from './fromLessonG4';
import { g4RectSideFromArea, g4SideFromPerimeter } from './fromLessonG4Side';
import { g4Continued } from './fromLessonG4Then';
import { moreFromLesson } from './fromLessonMore';
import { round2FromLesson } from './fromLessonRound2';
import { round3FromLesson } from './fromLessonRound3';
import { beatReaching, firstFigure, numbersOf, workStarts } from './lessonRead';
import { keyedNumber } from './numbers';
import type { GeoScene } from './types';
import type { LessonAccept } from '../registry';

/** Chapters whose questions get the geometry board (Grade 5 for now). */
export const GEOMETRY_NODES: ReadonlySet<string> = new Set(['gr5_area', 'gr5_angles', 'gr5_triangles']);

const AREA = /\bareas?\b/i;
const PERIMETER = /\bperimeters?\b/i;

/** Area or perimeter, when the text asks for exactly one of them. */
function asksIn(texts: string[]): 'area' | 'perimeter' | null {
  const all = texts.join(' \n ');
  const a = AREA.test(all);
  const p = PERIMETER.test(all);
  return a && !p ? 'area' : p && !a ? 'perimeter' : null;
}

export function geometryFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  _node?: string,
  accept?: LessonAccept<GeoScene>,
): LivingLesson<GeoScene> | null {
  // The first five kinds of scene come first, exactly as before; the newer kinds only take
  // questions those cannot serve.
  // Round 2 (./fromLessonRound2.ts) only takes what neither of those serves, and round 3
  // (./fromLessonRound3.ts) only what none of the three serves.
  // The Grade 4 reader (./fromLessonG4.ts) comes last of all: it only takes what none of the
  // others serves, so no scene served before changes.
  // `accept` is given for Grade 4 questions only (src/lib/living/registry.ts): a reader's lesson it
  // refuses is passed over and the next reader asked. Without it (Grade 5) nothing changes.
  // Last of all, Grade 4 only (./fromLessonG4Then.ts): a lesson the gate refused for handing back
  // after one step goes on with the lesson's own next lines; then (./fromLessonG4Side.ts) a side of
  // a triangle back from the perimeter the question states, the two ways Grade 4 lessons work it,
  // and a rectangle's other side back from its area.
  return g5Readers(questionId, beats, correctOptionText, accept)
    ?? g4FromLesson(questionId, beats, correctOptionText, READERS, accept)
    ?? g4Continued(questionId, beats, correctOptionText, READERS, accept)
    ?? g4SideFromPerimeter(questionId, beats, correctOptionText, accept)
    ?? g4RectSideFromArea(questionId, beats, correctOptionText, accept);
}

const READERS: GeoReader[] = [
  (id, b, k) => firstKinds(id, b, k),
  (id, b, k) => moreFromLesson(id, b, k),
  (id, b, k) => round2FromLesson(id, b, k),
  (id, b, k) => round3FromLesson(id, b, k),
];

/** The readers as they were before Grade 4 (every Grade 5 scene comes from these alone). */
export function g5Readers(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  accept?: LessonAccept<GeoScene>,
): LivingLesson<GeoScene> | null {
  for (const read of READERS) {
    const lesson = read(questionId, beats, correctOptionText);
    if (lesson && (!accept || accept(lesson))) return lesson;
  }
  return null;
}

function firstKinds(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<GeoScene> | null {
  const fig = firstFigure(beats);
  const start = workStarts(beats);
  if (!fig || !start) return null;
  // Clock faces, compasses and everything else stay on the ordinary lesson.
  if (fig.spec.kind !== 'angles' && fig.spec.kind !== 'triangle' && fig.spec.kind !== 'rectangle') return null;

  // The lesson must work before it answers, with nothing worked out before its figure.
  const answered = answeredAt(beats);
  if (answered >= 0 && answered <= fig.beat) return null;
  for (let b = 0; b <= fig.beat; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length && (b < fig.beat || i < fig.op); i++) {
      const o = ops[i];
      // Restating the problem ("45½ + ? = 90") is fine; working something out is not.
      if (o.op === 'write' && o.tone !== 'given' && !o.label && !o.text.includes('?')) return null;
    }
  }

  // The question as the lesson states it: its given lines (else what it says before the figure).
  const given: string[] = [];
  for (const b of beats) for (const o of b.board ?? []) if (o.op === 'write' && o.tone === 'given') given.push(o.text);
  const stated = given.length > 0 ? given : beats.slice(0, fig.beat + 1).map((b) => b.say);

  const spec = fig.spec;
  const figureWords: string[] = [];
  if (spec.kind === 'rectangle') figureWords.push(spec.inside ?? '', spec.note ?? '');
  if (spec.kind === 'triangle') figureWords.push(spec.note ?? '');
  // What a shape question asks for: from the question, else from an area unit in the keyed
  // answer ("96 sq cm"). Failing both, the lesson's own words may say ("the area of the floor
  // first"), but then the scene only works out that step and hands back to the lesson.
  let asks = asksIn([...stated, ...figureWords]);
  if (!asks && /\bsq\b|\bsq\.|²|\bsquare\b/i.test(correctOptionText)) asks = 'area';
  let handBackOnly = false;
  if (!asks && spec.kind !== 'angles') {
    const until = answered >= 0 ? answered : beats.length - 1;
    const words: string[] = [];
    for (const b of beats.slice(0, until + 1)) {
      words.push(b.say);
      for (const o of b.board ?? []) if (o.op === 'write') words.push(o.text);
    }
    asks = asksIn(words);
    handBackOnly = asks !== null;
  }

  const scene = buildGeoScene({ id: questionId, figure: spec, asks });
  if (!scene || geometryProblems(scene).length > 0) return null;

  // Every given on the stage is a number the question states.
  const statedNumbers = numbersOf(stated.join(' \n '));
  for (const m of scene.stage.measures) {
    if (m.unknown || m.hidden || m.id === 'total') continue;
    if (!statedNumbers.some((v) => eq(v, m.value))) return null;
  }

  const value = scene.result.value;
  const keyed = keyedNumber(correctOptionText, scene.result.family, scene.result.unit);
  if (keyed && eq(keyed, value) && !handBackOnly) return assembleLesson(beats, scene, start);

  // The lesson takes it from the scene's value to the keyed answer itself.
  const reached = beatReaching(beats, fig.beat, value);
  if (reached < 0 || reached >= beats.length - 1) return null;
  if (answered >= 0 && reached > answered) return null;
  return assembleLesson(beats, scene, start, reached);
}
