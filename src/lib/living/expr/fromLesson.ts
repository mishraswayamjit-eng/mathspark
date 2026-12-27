/**
 * The expressions board ('expr'): Living Maths for a question whose "Explain it to
 * me" lesson simplifies an expression (BODMAS, multi-step operations, decimals,
 * putting values in for letters).
 *
 * The lesson (written and checked offline) supplies the expression; the generator
 * (./build.ts) works out the ladder. A lesson is made only when all of these hold:
 *   - the lesson's first written line of maths (not a label) is an expression the
 *     generator can teach, with at least two operations (a single sum belongs to the
 *     place-value board), written before the lesson writes its answer (a lesson that
 *     answers first is a trap question: the working is a side note);
 *   - for a substitution, the lesson's own label lines give the letters' values and
 *     the expression with letters, and putting the values in gives that first line
 *     exactly (otherwise the scene starts from the first line itself);
 *   - the keyed answer is exactly one number, and either it is the scene's value, or
 *     the lesson itself later writes a line ending "= <the scene's value>" and its own
 *     remaining beats (checked offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (./checks.ts).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { answeredAt, assembleLesson, beatWriting, writesOf, type LivingLesson } from '../lessonParts';
import type { ExprScene } from './types';
import { buildExpressionScene, type ExprSceneInput } from './build';
import { exprProblems } from './checks';
import { evaluate, numValue, readExpression } from './tokens';

/** Chapters this board serves. On ops1, ops2 and decimals it takes only lines with two or more operations. */
export const EXPR_NODES: ReadonlySet<string> = new Set([
  'gr5_bodmas',
  'gr5_algebra',
  'gr5_integers',
  'gr5_operations1',
  'gr5_operations2',
  'gr5_decimals',
]);

/** Only maths: digits, letters, signs and brackets. */
const MATHS_ONLY = /^[0-9a-zA-Z+−\-×÷()[\]{}.\s]+$/;

/** "8 − 0.7 + 0.12 = ?" → "8 − 0.7 + 0.12"; null when the line is not an expression on its own. */
function expressionOf(text: string): string | null {
  const t = text.replace(/\s*=\s*\?\s*$/, '').replace(/(Rs\.|₹)\s*/g, '').trim();
  if (!t || !MATHS_ONLY.test(t)) return null;
  if (!/[+−\-×÷]/.test(t) || !/\d/.test(t)) return null;
  return t;
}

/** The numbers in an answer choice, exactly: "₹ 45" → [45], "7.42" → [7.42], "−6" → [−6]. */
function exactNumbersIn(text: string): Q[] | null {
  const out: Q[] = [];
  const re = /([−-])?(\d[\d,]*)(\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const whole = m[2].replace(/,/g, '');
    if (!/^\d+$/.test(whole)) return null;
    try {
      const v = R.parseDecimal(whole + (m[3] ?? ''));
      out.push(m[1] ? R.neg(v) : v);
    } catch {
      return null;
    }
  }
  return out;
}

/** The keyed answer is exactly this one number. */
function keyedExactly(correctOptionText: string, value: Q): boolean {
  const nums = exactNumbersIn(correctOptionText);
  return !!nums && nums.length === 1 && R.eq(nums[0], value);
}

/** The keyed answer is one number (not a statement, an expression or "none of these"). */
function keyedOneNumber(correctOptionText: string): boolean {
  const nums = exactNumbersIn(correctOptionText);
  return !!nums && nums.length === 1;
}

/** A line the lesson writes that ends "= value": where it reaches what the scene worked out. */
function reaches(value: Q): (text: string) => boolean {
  return (text) => {
    const m = /=\s*(−?\d+(?:\.\d+)?)\s*$/.exec(text.replace(/[₹]/g, '').trim());
    if (!m) return false;
    try {
      return R.eq(numValue(m[1]), value);
    } catch {
      return false;
    }
  };
}

/** The keyed answer is the scene's like-terms answer: the same in the letter at 0, 1 and 2. */
function keyedTerms(correctOptionText: string, scene: ExprScene): boolean {
  const letter = scene.test?.letter;
  if (!letter) return false;
  try {
    let n = 0;
    const key = readExpression(correctOptionText.trim(), () => 'q' + ++n);
    const mine = readExpression(scene.value, () => 'm' + ++n);
    if (key.some((t) => t.kind === 'var' && t.letter !== letter) || !key.some((t) => t.kind === 'var')) return false;
    return [0, 1, 2].every((x) => {
      const m = new Map([[letter, R.q(x)]]);
      return R.eq(evaluate(key, m), evaluate(mine, m));
    });
  } catch {
    return false;
  }
}

const GIVEN = /^\s*([a-zA-Z])\s*=\s*(\d+(?:\.\d+)?)\s*$/;

/**
 * From the lesson's label lines before the start: the letters' values ("x = 7",
 * "x = 5, y = 1") and the expression with letters ("2x + 2 − 3"), when it writes them.
 */
function substitutionOf(labels: string[]): { letters: string; given: Record<string, string> } | null {
  const given: Record<string, string> = {};
  let letters: string | null = null;
  for (const label of labels) {
    const parts = label.split(',');
    const found: Record<string, string> = {};
    let expr: string | null = null;
    let clean = true;
    for (const p of parts) {
      const g = GIVEN.exec(p);
      if (g) { found[g[1]] = g[2]; continue; }
      const t = p.trim();
      if (MATHS_ONLY.test(t) && /[a-zA-Z]/.test(t) && !expr) { expr = t; continue; }
      clean = false;
    }
    if (!clean) continue;
    Object.assign(given, found);
    if (expr) letters = expr;
  }
  if (!letters || Object.keys(given).length === 0) return null;
  return { letters, given };
}

export function exprFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<ExprScene> | null {
  const answered = answeredAt(beats);
  const writes = writesOf(beats);
  const first = writes.find((w) => !w.label);
  if (!first) return null;
  // A lesson that writes its answer first: the working is only a side note.
  if (answered >= 0 && first.beat > answered) return null;
  const answerOp = (beats[first.beat].board ?? [])[first.op];
  if (answerOp && answerOp.op === 'write' && answerOp.tone === 'answer') return null;
  const start = expressionOf(first.text);
  if (!start) return null;

  const base: ExprSceneInput = { id: questionId, start, firstSay: beats[first.beat].say };
  const labels = writes.filter((w) => w.label && (w.beat < first.beat || (w.beat === first.beat && w.op < first.op))).map((w) => w.text);
  const sub = substitutionOf(labels);
  const scene = (sub ? buildExpressionScene({ ...base, ...sub }) : null) ?? buildExpressionScene(base);
  if (!scene) return null;
  if (exprProblems(scene).length > 0) return null;

  const at = { beat: first.beat, op: first.op };
  // Like terms: the keyed answer is the same expression ("14x + 4").
  if (scene.check === 'testNumber') return keyedTerms(correctOptionText, scene) ? assembleLesson(beats, scene, at) : null;
  if (!keyedOneNumber(correctOptionText)) return null;
  const value = numValue(scene.value);
  if (keyedExactly(correctOptionText, value)) return assembleLesson(beats, scene, at);

  // The lesson takes it from the scene's value to the keyed answer itself.
  const reached = beatWriting(beats, first.beat, reaches(value));
  if (reached < 0 || reached >= beats.length - 1) return null;
  if (answered >= 0 && answered <= reached) return null;
  return assembleLesson(beats, scene, at, reached);
}
