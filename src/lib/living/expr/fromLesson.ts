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
 *
 * Integer scenes (design V3, `integerFromLesson`): when the above makes nothing, a
 * lesson that works with negative numbers by plus and minus may still get a ladder
 * with a number-line strip. Its first written line of maths is either
 *   - a plus or minus of whole numbers ("(−6) + 9 = ?", "4 − 10 = ?"), or
 *   - the start of a run of moves, each line "a ± b = c" starting where the last
 *     ended ("−3 + 8 = 5", "5 − 11 = −6"): the run is written as one line
 *     ("−3 + 8 − 11") and worked out left to right, so every line the ladder writes
 *     is a running value the lesson itself wrote (checked here, line by line).
 * A negative number must appear (in the start or a result): plus and minus of
 * positive numbers is not what this strip is for. Lessons that cross out their own
 * lines, or ask a question on the beat that writes the start line, are trap lessons
 * and get no scene. The keyed answer must be exactly the scene's value, written as a
 * plain number ("−6", "−6°C", "−10 metres", "+9"); anything else ("5 degrees below
 * zero", "17 steps to the right") hands back to the lesson's own checked ending at
 * the line where the lesson wrote the scene's value, or gets no scene.
 */

import type { TeachBeat } from '@/lib/teach/types';
import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { answeredAt, assembleLesson, beatWriting, writesOf, type LivingLesson, type Written } from '../lessonParts';
import type { ExprScene } from './types';
import { buildExpressionScene, type ExprSceneInput } from './build';
import { exprProblems } from './checks';
import { evaluate, evaluateText, numValue, readExpression } from './tokens';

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

/** The intro's words already say every letter's value ("x is 6", "a is 1, b is 2 and c is 3"). */
function valuesSaid(intro: TeachBeat[], given: Record<string, string>): boolean {
  const said = intro.map((b) => b.say).join(' ');
  return Object.entries(given).every(([letter, value]) => {
    const v = value.replace('.', String.raw`\.`);
    return new RegExp(String.raw`(^|[^A-Za-z])${letter} is ${v}(?![\d.]*\d)`).test(said);
  });
}

export function exprFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node?: string,
): LivingLesson<ExprScene> | null {
  const ladder = ladderFromLesson(questionId, beats, correctOptionText);
  if (ladder) return ladder;
  // The number-line strip is for the integers chapter only (the registry always says which
  // chapter; tests that leave it out see every scene the board can make).
  if (node !== undefined && node !== 'gr5_integers') return null;
  return integerFromLesson(questionId, beats, correctOptionText);
}

function ladderFromLesson(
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
  const givenSaid = !!sub && valuesSaid(beats.slice(0, first.beat), sub.given);
  const scene = (sub ? buildExpressionScene({ ...base, ...sub, ...(givenSaid ? { givenSaid } : {}) }) : null) ?? buildExpressionScene(base);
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

// ── Integer scenes (design V3) ───────────────────────────────────────────────

/** A number as the lessons write it in a running sum: "12", "−12", "(−12)". */
const INT = String.raw`(\(−\d+\)|−?\d+)`;
/** One move of a run: "−3 + 8 = 5", "2 − (−2) = 4". */
const MOVE = new RegExp(`^${INT} ([+−]) ${INT} = ${INT}$`);

/**
 * The keyed answer is exactly this number, written as a plain number with at most a
 * unit or a rupee sign: "−6", "−6°C", "−10 metres", "+9", "₹45". Anything with more
 * words ("5 degrees below zero", "17 steps to the right") is not read as a number.
 */
export function keyedPlainly(correctOptionText: string, value: Q): boolean {
  const t = correctOptionText.replace(/-/g, '−').trim();
  const m = /^([+−])?\s*(?:₹|Rs\.?)?\s*(\d+)(?:\s*(?:°\s*C|degrees?(?: Celsius)?|metres?|m|cm|km|floors?|points?|rupees|units?))?$/i.exec(t);
  if (!m) return false;
  const v = R.parseDecimal(m[2]);
  return R.eq(m[1] === '−' ? R.neg(v) : v, value);
}

interface Run {
  /** The run written as one line: "−3 + 8 − 11". */
  start: string;
  /** The running values the lesson wrote, in order: [5, −6]. */
  values: Q[];
  /** The beat of each line of the run. */
  beats: number[];
  /** The beat of the run's last line. */
  lastBeat: number;
}

/** The run's first `n` lines. */
function runPrefix(run: Run, n: number): Run | null {
  if (n < 1) return null;
  const parts = run.start.split(' ').slice(0, 1 + 2 * n);
  return { start: parts.join(' '), values: run.values.slice(0, n), beats: run.beats.slice(0, n), lastBeat: run.beats[n - 1] };
}

/**
 * The run of moves that starts at the lesson's first line of maths: each line
 * "a ± b = c", true, starting where the last ended, with no other line written in
 * between. It stops before the lesson's answer line.
 */
function runFrom(beats: TeachBeat[], first: Written, writes: Written[]): Run | null {
  const from = writes.indexOf(first);
  const parts: string[] = [];
  const values: Q[] = [];
  const lineBeats: number[] = [];
  let at: Q | null = null;
  for (let i = from; i < writes.length; i++) {
    const w = writes[i];
    const op = (beats[w.beat].board ?? [])[w.op];
    if (op && op.op === 'write' && op.tone === 'answer') break;
    const m = MOVE.exec(w.text.replace(/-/g, '−').trim());
    if (!m || w.label) break;
    let a: Q;
    let b: Q;
    let c: Q;
    try {
      a = numValue(m[1]);
      b = numValue(m[3]);
      c = numValue(m[4]);
    } catch {
      break;
    }
    if (at && !R.eq(a, at)) break;
    // The lesson's own line must be true.
    if (!R.eq(m[2] === '+' ? R.add(a, b) : R.sub(a, b), c)) return null;
    if (!at) parts.push(m[1].startsWith('(') ? m[1].slice(1, -1) : m[1]);
    parts.push(m[2], m[3].startsWith('−') ? `(${m[3]})` : m[3]);
    values.push(c);
    lineBeats.push(w.beat);
    at = c;
  }
  if (values.length === 0) return null;
  return { start: parts.join(' '), values, beats: lineBeats, lastBeat: lineBeats[lineBeats.length - 1] };
}

export function integerFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<ExprScene> | null {
  const answered = answeredAt(beats);
  const writes = writesOf(beats);
  const first = writes.find((w) => !w.label);
  if (!first) return null;
  if (answered >= 0 && first.beat > answered) return null;
  // Trap lessons: the lesson crosses out its own working, or asks while it writes the start.
  if (beats.some((b) => (b.board ?? []).some((op) => op.op === 'strike'))) return null;
  if (beats[first.beat].ask) return null;
  const firstOp = (beats[first.beat].board ?? [])[first.op];
  if (firstOp && firstOp.op === 'write' && firstOp.tone === 'answer') return null;

  // The start: a plus or minus written on its own, or a run of moves.
  const own = expressionOf(first.text);
  let run = own ? null : runFrom(beats, first, writes);
  const worth = (src: string): Q | null => {
    try {
      return evaluateText(src);
    } catch {
      return null;
    }
  };
  // A run that goes on into the beat where the lesson writes its answer: all of it when it
  // ends on the keyed answer, else only the lines before that beat (the lesson takes over).
  if (run && answered >= 0 && run.lastBeat >= answered) {
    const end = worth(run.start);
    if (!end || !keyedPlainly(correctOptionText, end)) run = runPrefix(run, run.beats.filter((b) => b < answered).length);
  }
  const start = own ?? run?.start;
  if (!start) return null;
  const value = worth(start);
  if (!value) return null;
  const keyed = keyedPlainly(correctOptionText, value);
  const input: ExprSceneInput = {
    id: questionId,
    start,
    integers: true,
    reach: !keyed,
    firstSay: run
      ? `Let us write all the moves in one line, and make them one at a time.`
      : beats[first.beat].say,
  };
  const scene = buildExpressionScene(input);
  if (!scene || !scene.numberLine) return null;
  if (exprProblems(scene).length > 0) return null;

  // A negative number must be in it: that is what the strip is for.
  const solving = scene.lines.filter((l) => (l.kind ?? 'solve') === 'solve');
  const leftValues = solving.map((l) => (l.tokens[0]?.kind === 'num' ? numValue(l.tokens[0].text) : null));
  const startNums = scene.lines[0].tokens.flatMap((t) => (t.kind === 'num' ? [numValue(t.text)] : []));
  if (![...startNums, ...leftValues].some((v) => v && R.sign(v) < 0)) return null;

  // A run: every line of the ladder is a running value the lesson itself wrote.
  if (run) {
    if (leftValues.length !== run.values.length || !leftValues.every((v, i) => v && R.eq(v, run.values[i]))) return null;
  }

  const at = { beat: first.beat, op: first.op };
  if (keyed) return assembleLesson(beats, scene, at);

  // Hand back to the lesson's own ending where it wrote the scene's value.
  const reached = run ? run.lastBeat : beatWriting(beats, first.beat, reaches(value));
  if (reached < 0 || reached >= beats.length - 1) return null;
  if (answered >= 0 && answered <= reached) return null;
  // The scene stands in for every line the lesson writes up to there; the run is all of them.
  if (run) {
    const inScene = writes.filter((w) => (w.beat > first.beat || (w.beat === first.beat && w.op >= first.op)) && w.beat <= reached);
    if (inScene.length !== run.values.length) return null;
  }
  return assembleLesson(beats, scene, at, reached);
}
