/**
 * The equations board ('flow'): Living Maths for a question whose "Explain it to me"
 * lesson solves a linear equation.
 *
 * The lesson (written and checked offline) supplies the equation and the story
 * that leads to it; the generator works out the moves. A Living lesson has three
 * parts (src/lib/living/lessonParts.ts):
 *   - intro: the lesson's own beats before the equation (the story, any figure),
 *     played as written;
 *   - the Living scene: the equation solved down the page and checked, and, when
 *     the question asks for something worked out from the unknown ("4x + 1 = ?"),
 *     that worked out too;
 *   - after: when the question asks for more than the scene works out, the
 *     lesson's own beats from where it reaches the unknown's value to the end.
 *
 * It is used only when every one of these holds:
 *   - the question's chapter is one this board covers (FLOW_NODES);
 *   - one of the lesson's lines is an equation the generator can teach, and still
 *     needs solving, written before the lesson reaches its answer (an equation
 *     after the answer is a side note, as in "we never needed x");
 *   - the scene agrees with the answer: either the keyed answer is the scene's
 *     answer (the unknown, or what the finish works out), or the lesson itself
 *     writes "x = <the scene's answer>" and its own remaining beats (checked
 *     offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (sceneProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { FlowScene } from './flow';
import { buildLinearScene } from './build/linear';
import { sceneProblems } from './sceneChecks';
import { livingOpenTo, parseLivingGrades } from './grades';
import { answeredAt, assembleLesson, beatWriting, close, keyedIs, numbersIn, writesOf, type LivingLesson } from './lessonParts';

export { numbersIn };
export type { LivingLesson };

/**
 * Chapters (topic-tree nodes) whose questions get the equations board. Equations is its own
 * chapter. In the others it serves only an equation the lesson solves, and only when no
 * other board serves the question: it is tried last (src/lib/living/registry.ts).
 * Triangles stays closed for now: it has no lesson of its own on the Living Maths home, so
 * opening it would point its topic page at the equations board instead of geometry.
 */
export const FLOW_NODES: ReadonlySet<string> = new Set([
  'gr5_equations',
  'gr5_squares',
  'gr5_bodmas',
  'gr5_algebra',
  'gr5_fractions',
  'gr5_percentage',
  'gr5_angles',
  'gr5_area',
]);

/** On unless switched off with LIVING_MATHS=off. */
export function livingMathsOn(): boolean {
  return (process.env.LIVING_MATHS ?? '').trim().toLowerCase() !== 'off';
}

/**
 * The grades Living Maths is open to: `LIVING_GRADES` (comma-separated; unset means `5`,
 * see ./grades.ts for how it is read), or none at all when LIVING_MATHS=off. The one place
 * the switch is read; everything that serves or counts scenes asks here.
 */
export function livingGrades(): number[] {
  return livingMathsOn() ? parseLivingGrades(process.env.LIVING_GRADES) : [];
}

/** True when Living Maths is on and open to this grade. */
export function livingGradeOn(grade: number | null | undefined): boolean {
  return livingOpenTo(grade, livingGrades());
}

/** Only maths characters: a line the lesson writes as an equation. */
const MATHS_ONLY = /^[0-9a-zA-Z+−\-().\s=]+$/;

/** An equation line may also take the square root of its unknown ("√x + 10 = 22"). */
const EQUATION_ONLY = /^[0-9a-zA-Z+−\-().\s=√]+$/;

/** "5 × c" → "5c", "S × 10" → "10S": a number times the letter, written the usual way. */
export function tidyEquation(text: string): string {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*×\s*([a-zA-Z])(?![a-zA-Z0-9])/g, '$1$2')
    .replace(/(^|[^a-zA-Z0-9.])([a-zA-Z])\s*×\s*(\d+(?:\.\d+)?)/g, '$1$3$2')
    .trim();
}

/** What the question asks for, when the lesson writes it as maths: "4x + 1 = ?" → "4x + 1". */
function targetOf(beats: TeachBeat[]): string | undefined {
  for (const w of writesOf(beats)) {
    const m = /^(.+?)\s*=\s*\?$/.exec(tidyEquation(w.text));
    if (m && MATHS_ONLY.test(m[1]) && /[a-zA-Z]/.test(m[1])) return m[1].trim();
  }
  return undefined;
}

/** A line "x = value" for this letter and value. */
function solvesTo(letter: string, value: number): (text: string) => boolean {
  return (text) => {
    const m = /^([a-zA-Z])=(-?\d+(?:\.\d+)?)$/.exec(text.replace(/\s+/g, '').replace(/−/g, '-'));
    return !!m && m[1] === letter && close(Number(m[2]), value);
  };
}

export function livingFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<FlowScene> | null {
  const target = targetOf(beats);
  const answers = numbersIn(correctOptionText);
  const answered = answeredAt(beats);

  // Each line the lesson writes as an equation, in order, until one makes a Living scene.
  for (const w of writesOf(beats)) {
    if (answered >= 0 && w.beat > answered) break;
    const equation = tidyEquation(w.text);
    if (!equation.includes('=') || !EQUATION_ONLY.test(equation) || !/[a-zA-Z]/.test(equation)) continue;
    const input = { id: questionId, equation, firstSay: beats[w.beat].say };
    const plain = buildLinearScene(input);
    // There must be something to solve: not a line that is already the answer.
    if (!plain || plain.lines.filter((l) => (l.kind ?? 'solve') === 'solve').length < 2) continue;
    const value = plain.check.value;
    const start = { beat: w.beat, op: w.op };

    let lesson: LivingLesson<FlowScene> | null = null;
    if (keyedIs(correctOptionText, value)) {
      lesson = assembleLesson(beats, plain, start);
    } else {
      const finished = target !== undefined ? buildLinearScene({ ...input, target }) : null;
      if (finished && finished.finish && keyedIs(correctOptionText, finished.finish.value)) {
        lesson = assembleLesson(beats, finished, start);
      } else {
        // The lesson takes it from the unknown's value to the keyed answer itself.
        const reached = beatWriting(beats, w.beat, solvesTo(plain.check.variable, value));
        if (reached < 0) continue;
        const last = answers[answers.length - 1];
        if (reached === beats.length - 1 && !(last !== undefined && close(last, value))) continue;
        lesson = assembleLesson(beats, plain, start, reached);
      }
    }
    if (sceneProblems(lesson.scene).length > 0) continue;
    return lesson;
  }
  return null;
}
