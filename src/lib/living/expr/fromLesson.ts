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
import { answeredAt, assembleLesson, beatWriting, numbersIn, writesOf, type LivingLesson, type Written } from '../lessonParts';
import type { ExprScene, ExprToken } from './types';
import { buildCompareScene, buildExpressionScene, buildGapScene, type ExprSceneInput } from './build';
import { exprProblems } from './checks';
import { apply, evaluate, evaluateText, lineText, numText, numValue, readExpression } from './tokens';
import { isGrade4Question } from './grade4';
import type { LessonAccept } from '../registry';

/**
 * Chapters this board serves. On ops1, ops2 and decimals it takes only lines with two or more
 * operations. On gr5_squares it takes only lines with two or more squares ("3² + 4²"): a
 * single square belongs to the squares board.
 */
export const EXPR_NODES: ReadonlySet<string> = new Set([
  'gr5_bodmas',
  'gr5_squares',
  'gr5_algebra',
  'gr5_integers',
  'gr5_operations1',
  'gr5_operations2',
  'gr5_decimals',
]);

/** Only maths: digits, letters, signs, brackets and squares. */
const MATHS_ONLY = /^[0-9a-zA-Z+−\-×÷()[\]{}.²\s]+$/;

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
  accept?: LessonAccept<ExprScene>,
): LivingLesson<ExprScene> | null {
  // On gr5_squares only lines with two or more squares: one square is the squares board's.
  const fits = (l: LivingLesson<ExprScene> | null) =>
    l && !(node === 'gr5_squares' && l.scene.lines[0].tokens.filter((t) => t.kind === 'sq').length < 2) ? l : null;
  const lesson = fits(anyExprLesson(questionId, beats, correctOptionText, node));
  if (!isGrade4Question(questionId)) return lesson;
  // Grade 4 (Release 4.3): when the ways above make nothing, or make a lesson the registry would
  // not show a Grade 4 child (`accept`, passed only for Grade 4), the Grade 4 ways are tried.
  if (lesson && (!accept || accept(lesson))) return lesson;
  return fits(grade4More(questionId, beats, correctOptionText, accept)) ?? lesson;
}

function anyExprLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  node?: string,
): LivingLesson<ExprScene> | null {
  const ladder = ladderFromLesson(questionId, beats, correctOptionText);
  if (ladder) return ladder;
  // The number-line strip is for the integers chapter only (the registry always says which
  // chapter; tests that leave it out see every scene the board can make).
  if (node === undefined || node === 'gr5_integers') {
    const strip = integerFromLesson(questionId, beats, correctOptionText);
    if (strip) return strip;
  }
  // The shapes added in Dec 2026 (each tried only when the ones above make nothing, so every
  // scene served before stays exactly as it was): the keyed answer names an expression, a run
  // of single steps written as one line, and a later line of the lesson that comes to the key.
  // (A later line goes before a run: a run can join two numbers that only look alike.)
  const more = claimFromLesson(questionId, beats, correctOptionText)
    ?? lateFromLesson(questionId, beats, correctOptionText)
    ?? runFromLesson(questionId, beats, correctOptionText);
  if (more) return more;
  // Integer shapes added in Dec 2026, round 2 (design/living-maths/boards/integers-round2.md),
  // tried last so every scene served before stays exactly as it was: moves with negative
  // numbers that start later in the lesson, gaps through 0, and comparing on the line.
  if (node === undefined || node === 'gr5_integers') {
    const later = laterIntegerFromLesson(questionId, beats, correctOptionText) ?? compareFromLesson(questionId, beats, correctOptionText);
    if (later) return later;
  }
  // Grade 4 shapes (Phase 2, design/living-maths/G4-PLAN.md), tried last and only for Grade 4
  // questions, so no Grade 5 scene changes.
  if (isGrade4Question(questionId)) return valuesInFromLesson(questionId, beats, correctOptionText);
  return null;
}

/**
 * Grade 4 shapes added in Release 4.3 (tried only for Grade 4 questions, and only when every
 * way above makes nothing or makes a lesson the registry would not show a Grade 4 child), in
 * order: the keyed option worked out part by part with the letters' values put in; the left
 * side of a "which sign goes in the box?" question; a run whose steps the lesson first writes
 * without their result; and steps that come together from two parts ("11 × 12", "6 × 20", then
 * "132 + 120").
 */
function grade4More(questionId: string, beats: TeachBeat[], correctOptionText: string, accept?: LessonAccept<ExprScene>): LivingLesson<ExprScene> | null {
  const ways = [optionInParts, signBoxFromLesson, restatedRunFromLesson, partsFromLesson];
  for (const way of ways) {
    const lesson = way(questionId, beats, correctOptionText);
    if (lesson && (!accept || accept(lesson))) return lesson;
  }
  return null;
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
  // The scene stops at a middle value, so it must not call it the answer ("So we are at N").
  const onTheWay = { ...base, reach: true };
  const handBack = (sub ? buildExpressionScene({ ...onTheWay, ...sub, ...(givenSaid ? { givenSaid } : {}) }) : null) ?? buildExpressionScene(onTheWay);
  if (!handBack || exprProblems(handBack).length > 0) return null;
  if (!R.eq(numValue(handBack.value), value)) return null;
  return assembleLesson(beats, handBack, at, reached);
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

// ── Shapes added in Dec 2026 ─────────────────────────────────────────────────
//
// Each is tried only after the ladder and integer paths above make nothing, so no scene
// served before changes. Each scene is still built by the generator and passes every
// truth rule (./checks.ts), including its own: rule 14 for a claim, 15 for a run, 16 for
// letters whose values come from the others.

/** The board's signs in keyed text: "-" → "−", "*" → "×", " / " → " ÷ ". */
function boardSigns(text: string): string {
  return text.replace(/\s\/\s/g, ' ÷ ').replace(/\*/g, '×').replace(/-/g, '−').replace(/\s+/g, ' ').trim();
}

/** The line as the board writes it, or null when the board cannot read it. */
function tidyOrNull(src: string): string | null {
  try {
    let n = 0;
    return lineText(readExpression(src, () => 'f' + ++n));
  } catch {
    return null;
  }
}

/** How many jobs a line has (signs and squares), or −1 when the board cannot read it. */
function opCount(src: string): number {
  try {
    let n = 0;
    return readExpression(src, () => 'o' + ++n).filter((t) => t.kind === 'op' || t.kind === 'sq').length;
  } catch {
    return -1;
  }
}

/** A written line's left side: "9 − 3 × 3 = 9 − 9 = 0" → "9 − 3 × 3"; "B: 5y + x = 10" → "5y + x". */
function leftOf(text: string): string {
  return text.replace(/^[A-D]:\s*/, '').replace(/(Rs\.|₹)\s*/g, '').split('=')[0].trim();
}

/** "expression = number": the two sides, or null. */
function equationOf(text: string): { left: string; right: Q } | null {
  const parts = text.split('=');
  if (parts.length !== 2) return null;
  const right = parts[1].trim().replace(/^-/, '−');
  if (!/^−?\d+(\.\d+)?$/.test(right)) return null;
  return { left: parts[0].trim(), right: numValue(right) };
}

/** The values put in for letters, and the letters worked out from them. */
interface Givens {
  given: Record<string, string>;
  derived: { letter: string; expr: string }[];
}

/**
 * The letters' values from the lesson's label lines: "a = 3,  b = 5,  c = b − a",
 * "x = 0, y = 2. Which has the value 10?". A letter given as an expression in the others is
 * worked out here, exactly, and must come to a plain number (a whole number or a short
 * decimal, not below 0). Pieces that are not "letter = something" are passed over.
 */
function givensOf(labels: string[]): Givens | null {
  const given: Record<string, string> = {};
  const derived: Givens['derived'] = [];
  for (const label of labels) {
    for (const raw of label.split(/,|;|\.\s+|\s{2,}|\band\b/)) {
      const seg = raw.trim().replace(/^If\s+/i, '');
      const m = /^([a-zA-Z])\s*=\s*(.+)$/.exec(seg);
      if (!m) continue;
      const [, letter, rhs] = m;
      let value: string | null = null;
      if (/^\d+(\.\d+)?$/.test(rhs)) value = rhs;
      else if (MATHS_ONLY.test(rhs) && /[a-zA-Z]/.test(rhs)) {
        try {
          const v = evaluateText(rhs, new Map(Object.entries(given).map(([k, x]) => [k, R.parseDecimal(x)])));
          value = R.sign(v) >= 0 ? numText(v, true) : null;
        } catch {
          value = null;
        }
        if (value === null) return null;
        derived.push({ letter, expr: tidyOrNull(rhs) ?? rhs });
      } else continue;
      if (given[letter] !== undefined && given[letter] !== value) return null;
      given[letter] = value;
    }
  }
  return { given, derived };
}

/** The letters expression with the values put in, as the generator writes it ("2 × 7 + 2 − 3"). */
function substituted(letters: string, given: Record<string, string>): string | null {
  try {
    let n = 0;
    const out = readExpression(letters, () => 's' + ++n).flatMap((t): ExprToken[] => {
      if (t.kind !== 'var') return [t];
      const v = given[t.letter];
      if (v === undefined) throw new Error('no value');
      return t.coef === ''
        ? [{ kind: 'num', id: 'v' + ++n, text: v }]
        : [{ kind: 'num', id: 'c' + ++n, text: t.coef }, { kind: 'op', id: 'x' + ++n, op: '×' }, { kind: 'num', id: 'v' + ++n, text: v }];
    });
    return lineText(out);
  } catch {
    return null;
  }
}

/** The boxes a template leaves for signs: "□", "[box]" or a run of underscores. */
const BOXES = /□|\[box\]|_{2,}/g;

interface ClaimPlan {
  claim: NonNullable<ExprScene['claim']>;
  /** The line to work out, with numbers (the letters already replaced). */
  start: string;
  /** The line with letters, for a substitution. */
  letters?: string;
  givens?: Givens;
  /** The number the line must come to, when the keyed answer or the template says it. */
  target?: Q;
  firstSay: string;
  ringSay: (v: string) => string;
}

/** What the keyed answer says the line to work out is, read with the lesson's labels. */
function claimPlan(correctOptionText: string, labels: string[], working: string[]): ClaimPlan | null {
  const key = boardSigns(correctOptionText);
  const simple = (start: string): boolean => opCount(start) >= 2 && !/[a-zA-Z]/.test(start);

  // A statement: "6 × 6 − 6 ÷ 6 = 35".
  const st = equationOf(key);
  if (st && simple(st.left) && !/[a-zA-Z]/.test(st.left)) {
    const start = tidyOrNull(st.left);
    if (!start) return null;
    return {
      claim: { kind: 'statement', text: `${start} = ${R.decimalText(st.right, 6)}` }, start, target: st.right,
      firstSay: 'Let us check this one. We work out the left side, one step at a time.',
      ringSay: (v) => `So it comes to ${v}, just as it says. This one is true!`,
    };
  }

  // An equation with letters is the keyed option ("5Z + 6 = 7Z − 8" for Z = 7): the scene
  // works out its left side; the lesson's own ending does the right side and compares.
  const both = key.split('=');
  if (both.length === 2 && /[a-zA-Z]/.test(both[0]) && /[a-zA-Z]/.test(both[1]) && !GIVEN.test(key)) {
    const text = tidyOrNull(both[0]);
    const right = tidyOrNull(both[1]);
    const givens = givensOf(labels);
    if (!text || !right || !givens) return null;
    const start = substituted(text, givens.given);
    if (!start || opCount(start) < 2) return null;
    return {
      claim: { kind: 'side', text: `${text} = ${right}` }, start, letters: text, givens,
      firstSay: '',
      ringSay: (v) => `So the left side comes to ${v}.`,
    };
  }

  // Values for the letters: "x = 2, y = 1", put into the lesson's equation "2x − 2y = 2".
  const pairs = key.split(',').map((p) => GIVEN.exec(p));
  if (pairs.length >= 1 && pairs.every((p) => p)) {
    const given: Record<string, string> = Object.fromEntries(pairs.map((p) => [(p as RegExpExecArray)[1], (p as RegExpExecArray)[2]]));
    for (const label of labels) {
      const eq = equationOf(boardSigns(label));
      if (!eq || !/[a-zA-Z]/.test(eq.left)) continue;
      const letters = tidyOrNull(eq.left);
      if (!letters) continue;
      const used = new Set(letters.match(/[a-zA-Z]/g) ?? []);
      if (used.size !== Object.keys(given).length || Array.from(used).some((l) => given[l] === undefined)) continue;
      const start = substituted(letters, given);
      if (!start || opCount(start) < 2) return null;
      return {
        claim: { kind: 'values', equation: `${letters} = ${R.decimalText(eq.right, 6)}` }, start, letters, givens: { given, derived: [] }, target: eq.right,
        firstSay: 'Let us try these values.',
        ringSay: (v) => `So it comes to ${v}, just as the equation says. These values fit!`,
      };
    }
    return null;
  }

  // Signs for the boxes: "+ × −", "×, ÷, −, =".
  const signs = key.replace(/,/g, ' ').split(' ').filter(Boolean);
  if (signs.length >= 2 && signs.every((g) => ['+', '−', '×', '÷', '='].includes(g))) {
    const template = labels.find((l) => (l.match(BOXES) ?? []).length === signs.length);
    if (!template) return null;
    let k = 0;
    const filled = boardSigns(template.replace(BOXES, () => signs[k++]));
    const parts = filled.split('=');
    if (parts.length > 2) return null;
    const start = tidyOrNull(parts[0]);
    if (!start || !simple(start)) return null;
    const right = parts.length === 2 ? parts[1].trim() : '';
    const target = /^\d+(\.\d+)?$/.test(right) ? R.parseDecimal(right) : undefined;
    return {
      claim: { kind: 'signs', template: template.trim(), signs }, start, target,
      firstSay: 'Let us put these signs in the boxes, in order, and work it out one step at a time.',
      ringSay: (v) => (target ? `So it comes to ${v}. These signs make it true!` : `So it comes to ${v}.`),
    };
  }

  // Brackets round part of the lesson's line: "(25 − 13)" in "3 × 25 − 13 + 4 = 40".
  const br = /^\((.+)\)$/.exec(key);
  if (br && !/[()]/.test(br[1])) {
    const inner = tidyOrNull(br[1]);
    if (!inner || opCount(inner) < 1 || /[a-zA-Z]/.test(inner)) return null;
    for (const label of [...labels, ...working]) {
      const left = tidyOrNull(leftOf(boardSigns(label)));
      if (!left || /[()[\]{}a-zA-Z]/.test(left)) continue;
      const at = ` ${left} `.indexOf(` ${inner} `);
      if (at < 0 || ` ${left} `.indexOf(` ${inner} `, at + 1) >= 0) continue;
      const start = `${left.slice(0, at)}(${inner})${left.slice(at + inner.length)}`;
      if (!simple(start)) continue;
      const eq = equationOf(boardSigns(label).replace(/^[A-D]:\s*/, ''));
      return {
        claim: { kind: 'brackets', plain: left, inner }, start, target: eq?.right,
        firstSay: 'Let us put the brackets in and work it out, one step at a time.',
        ringSay: (v) => `So it comes to ${v}.`,
      };
    }
    return null;
  }

  // The keyed option is an expression: "9 − 3 × 3", "(a + c) × b".
  if (/=/.test(key) || opCount(key) < 1) return null;
  const text = tidyOrNull(key);
  if (!text) return null;
  if (/[a-zA-Z]/.test(text)) {
    const givens = givensOf(labels);
    if (!givens) return null;
    const start = substituted(text, givens.given);
    if (!start || opCount(start) < 2) return null;
    return {
      claim: { kind: 'option', text }, start, letters: text, givens,
      firstSay: '',
      ringSay: (v) => `So this one comes to ${v}.`,
    };
  }
  if (opCount(text) < 2) return null;
  return {
    claim: { kind: 'option', text }, start: text,
    firstSay: 'Let us work out this one, one step at a time.',
    ringSay: (v) => `So this one comes to ${v}.`,
  };
}

/**
 * The keyed answer names an expression (an option, a statement, signs for boxes, brackets,
 * values for letters). The scene works that expression out, starting where the lesson
 * first writes it. It ends there when the expression comes to the number the keyed answer
 * or the template says, or when the lesson's own answer line says "expression = value";
 * otherwise it hands back to the lesson's own ending (which says least, greatest, and so on)
 * where the lesson writes the value.
 */
function claimFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  // A plain number keyed ("15", "−5", "₹23") names no expression.
  if (keyedOneNumber(correctOptionText) && !/[+−×÷*/=()-]/.test(correctOptionText.trim().replace(/^[−-]/, ''))) return null;
  const writes = writesOf(beats);
  const answered = answeredAt(beats);
  // Labels the lesson writes before its answer (the template, the letters' values).
  const labels = writes.filter((w) => w.label && (answered < 0 || w.beat <= answered)).map((w) => w.text);
  const working = writes.filter((w) => !w.label && (answered < 0 || w.beat <= answered)).map((w) => w.text);
  const plan = claimPlan(correctOptionText, labels, working);
  if (!plan) return null;

  // Where the lesson writes the line (preferring its working to its list of options).
  const forms = [tidyOrNull(plan.start), plan.letters ? tidyOrNull(plan.letters) : null].filter((f): f is string => !!f);
  const writesIt = (w: Written) => {
    const left = tidyOrNull(leftOf(boardSigns(w.text)));
    return !!left && forms.includes(left);
  };
  const atW = writes.find((w) => !w.label && writesIt(w)) ?? writes.find((w) => writesIt(w));
  if (!atW) return null;
  if (answered >= 0 && atW.beat > answered) return null;
  const at = { beat: atW.beat, op: atW.op };

  const givenSaid = !!plan.givens && valuesSaid(beats.slice(0, atW.beat), plan.givens.given);
  const input: ExprSceneInput = {
    id: questionId,
    start: plan.start,
    ...(plan.firstSay ? { firstSay: plan.firstSay } : {}),
    ringSay: plan.ringSay,
    claim: plan.claim,
    ...(plan.letters && plan.givens ? { letters: plan.letters, given: plan.givens.given, derived: plan.givens.derived } : {}),
    ...(givenSaid ? { givenSaid } : {}),
  };
  const scene = buildExpressionScene(input);
  if (!scene || scene.numberLine) return null;
  const value = numValue(scene.value);
  if (plan.target && R.eq(plan.target, value) && plan.claim.kind === 'brackets') {
    scene.claim = { ...plan.claim, target: scene.value };
  }
  if (exprProblems(scene).length > 0) return null;

  // It comes to the number the keyed answer or the template says.
  if (plan.target && R.eq(plan.target, value)) return assembleLesson(beats, scene, at);
  // (A template's number may be the line's value before the brackets go in: then the lesson
  // must say what the brackets make, below.)
  if (plan.target && plan.claim.kind !== 'brackets') return null;
  // The lesson's own answer line says "expression = value".
  const reached = beatWriting(beats, atW.beat, reaches(value));
  if (reached < 0) return null;
  if (reached === answered) {
    const says = writes.some((w) => w.beat === answered && writesIt(w) && reaches(value)(w.text));
    return says ? assembleLesson(beats, scene, at) : null;
  }
  // Otherwise the lesson's own ending says what the value means.
  if (reached >= beats.length - 1) return null;
  if (answered >= 0 && answered < reached) return null;
  return assembleLesson(beats, scene, at, reached);
}

// ── Runs: single steps written as one line ──────────────────────────────────

/** One step of a run: "8 × 2 = 16", "100 − 54 = 46" (plain numbers). */
const STEP = /^(\d+(?:\.\d+)?) ([+−×÷]) (\d+(?:\.\d+)?) = (\d+(?:\.\d+)?)$/;

const RANK: Record<string, number> = { '+': 1, '−': 1, '×': 2, '÷': 2 };

/** Wrap a part in the next free bracket ("(", then "[", then "{"), or null when all are used. */
function wrap(part: string): string | null {
  if (!part.includes('(')) return `(${part})`;
  if (!part.includes('[')) return `[${part}]`;
  if (!part.includes('{')) return `{${part}}`;
  return null;
}

/**
 * The lesson's first lines of maths are single steps, each starting from the result of the one
 * before ("8 × 2 = 16", "16 + 9 = 25"): the scene writes them as one line ("8 × 2 + 9") and works
 * it out, and every line of its ladder is a step the lesson wrote, in order (rule 15). A step
 * that uses the result on its right ("100 − 54 = 46") is allowed only when the lesson itself
 * writes the whole line somewhere ("(100 − 6 × 9) ÷ 2 = 23").
 */
function runFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  return runOf(questionId, beats, correctOptionText, writesOf(beats));
}

/** A run read from these lines of the lesson (all of them, or a Grade 4 reading that passes some over). */
function runOf(questionId: string, beats: TeachBeat[], correctOptionText: string, writes: Written[]): LivingLesson<ExprScene> | null {
  const answered = answeredAt(beats);
  const first = writes.find((w) => !w.label);
  if (!first) return null;
  if (answered >= 0 && first.beat > answered) return null;
  if (beats.some((b) => (b.board ?? []).some((op) => op.op === 'strike'))) return null;

  const steps: string[] = [];
  const stepBeats: number[] = [];
  let expr = '';
  let top = 0;
  let prev: Q | null = null;
  let leftOnly = true;
  for (let i = writes.indexOf(first); i < writes.length; i++) {
    const w = writes[i];
    if (w.label) break;
    const m = STEP.exec(w.text.trim());
    if (!m) break;
    const [, a, op, b, c] = m;
    let va: Q;
    let vb: Q;
    let vc: Q;
    try {
      va = R.parseDecimal(a);
      vb = R.parseDecimal(b);
      vc = R.parseDecimal(c);
      if (!R.eq(apply(va, op as '+', vb), vc)) return null;
    } catch {
      return null;
    }
    // A step that goes back to a number of the step before ("5 × 9 = 45", "45 ÷ 5 = 9") is the
    // lesson checking, not a run.
    const last = steps.length > 0 ? STEP.exec(steps[steps.length - 1]) : null;
    if (last && (R.eq(vc, R.parseDecimal(last[1])) || R.eq(vc, R.parseDecimal(last[3])))) break;
    if (!prev) {
      expr = `${a} ${op} ${b}`;
    } else if (R.eq(va, prev)) {
      const left = RANK[op] > top ? wrap(expr) : expr;
      if (!left) break;
      expr = `${left} ${op} ${b}`;
    } else if (R.eq(vb, prev)) {
      const right = RANK[op] < top ? expr : wrap(expr);
      if (!right) break;
      expr = `${a} ${op} ${right}`;
      leftOnly = false;
    } else break;
    top = RANK[op];
    steps.push(w.text.trim());
    stepBeats.push(w.beat);
    prev = vc;
    if (answered >= 0 && w.beat >= answered) break;
  }
  if (steps.length < 2 || !prev) return null;
  const start = tidyOrNull(expr);
  if (!start) return null;
  if (!leftOnly && !writes.some((w) => tidyOrNull(leftOf(w.text)) === start)) return null;

  const make = (reach: boolean) => {
    const made = buildExpressionScene({
      id: questionId, start, run: steps, ...(reach ? { reach: true } : {}),
      firstSay: 'Let us write these steps in one line, and work it out one step at a time.',
    });
    return !made || made.numberLine || exprProblems(made).length > 0 ? null : made;
  };
  const scene = make(false);
  if (!scene) return null;

  const at = { beat: first.beat, op: first.op };
  if (keyedExactly(correctOptionText, prev)) return assembleLesson(beats, scene, at);
  // Hand back to the lesson's own ending after the run's last step.
  const reached = stepBeats[stepBeats.length - 1];
  if (!keyedOneNumber(correctOptionText) || reached >= beats.length - 1) return null;
  if (answered >= 0 && answered <= reached) return null;
  // The scene stops at a middle value, so it must not call it the answer.
  const onTheWay = make(true);
  return onTheWay ? assembleLesson(beats, onTheWay, at, reached) : null;
}

// ── A later line of the lesson that comes to the key ─────────────────────────

/**
 * The lesson reasons first (trials, a puzzle) and later writes one line that comes to the keyed
 * number: "40 − 8 × 4 + 6", or its answer line "8 − 2 + 5 × 3 = 21". The scene works that line
 * out, ending on the key; the lesson's beats before it play as written. Only when the scene
 * stands in for every line the lesson writes from there to its answer (each is a line of the
 * ladder, or one of its steps), so no reasoning of the lesson's is skipped.
 */
function lateFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  if (!keyedOneNumber(correctOptionText)) return null;
  const answered = answeredAt(beats);
  const writes = writesOf(beats);
  const first = writes.find((w) => !w.label);
  if (!first) return null;
  const end = answered >= 0 ? answered : beats.length - 1;
  const working = writes.filter((w) => !w.label && w.beat <= end);
  for (const w of working) {
    // The first line was the ladder's to take (it refused); only its answer line is new here.
    const firstOp = (beats[w.beat].board ?? [])[w.op];
    if (w === first && !(firstOp && firstOp.op === 'write' && firstOp.tone === 'answer')) continue;
    const text = boardSigns(w.text.replace(/^[A-D]:\s*/, ''));
    const parts = text.split('=').map((p) => p.trim());
    const startText = expressionOf(parts[0]);
    if (!startText || /[a-zA-Z]/.test(startText) || opCount(startText) < 2) continue;
    // At least two numbers that are not 0 ("0 + 0 + 1" has nothing to work out).
    if ((startText.match(/\d+(\.\d+)?/g) ?? []).filter((n) => Number(n) !== 0).length < 2) continue;
    // Anything after "=" ends on a number (the lesson's own value for the line) or "?".
    const last = parts[parts.length - 1];
    if (parts.length > 1 && last !== '?' && !/^\d+(\.\d+)?$/.test(last)) continue;
    const scene = buildExpressionScene({ id: questionId, start: startText, firstSay: 'Here is the line to work out. Let us do it one step at a time.' });
    if (!scene || scene.numberLine || exprProblems(scene).length > 0) continue;
    const value = numValue(scene.value);
    if (!keyedExactly(correctOptionText, value)) continue;
    if (parts.length > 1 && last !== '?' && !R.eq(R.parseDecimal(last), value)) continue;
    // The scene stands in for every line written from here to the answer.
    const ladder = new Set(scene.lines.filter((l) => l.kind !== 'check').map((l) => l.text));
    const jobs = new Set(scene.lines.flatMap((l) => l.frames.flatMap((f) => (f.notes ?? []).map((n) => {
      const made = l.tokens.find((t) => t.id === n.at);
      return made && made.kind === 'num' ? `${n.text} = ${made.text}` : '';
    }))));
    const rest = working.filter((x) => x.beat > w.beat || (x.beat === w.beat && x.op >= w.op));
    const covered = rest.every((x) => {
      const t = boardSigns(x.text.replace(/^[A-D]:\s*/, ''));
      if (jobs.has(t)) return true;
      const left = tidyOrNull(t.split('=')[0].trim());
      return !!left && ladder.has(left);
    });
    if (!covered) continue;
    return assembleLesson(beats, scene, { beat: w.beat, op: w.op });
  }
  return null;
}

// ── Integer scenes, round 2: later moves and gaps through 0 ──────────────────
//
// Tried only when every path above makes nothing, and only in the integers chapter, so no
// scene served before changes. The scene may start at a later line of the lesson than its
// first line of maths (the lesson's beats before it play as written): the first line, in
// order, that is either
//   - a gap through 0: "8 + 14 = 22", where the lesson shows the numbers are the distances
//     of a point below 0 (−8) and a point above it (14) from 0: it writes "14 − (−8) = 22",
//     or a label before it names "−8" and "14" while the beat's words go "to 0"; or
//   - a run of moves ("100 − 115 = −15", "−10 + 4 = −6", "−6 − 2 = −8") with a negative
//     number in it, each line starting where the last ended (on a strip whose marks go up in
//     5s or more when the hops are long).
// The line must be the first its beat writes, on a beat that asks nothing (so the scene never
// skips a line nobody said, or a question of the lesson's); a run does not go on past a beat
// that asks something. The scene ends on the keyed answer, or hands back to the lesson's own
// ending at the line where the lesson wrote the scene's value, standing in for every line the
// lesson writes up to there.

/** "8 + 14 = 22": whole numbers, a gap through 0 when the lesson shows it is one. */
const GAP_LINE = /^(\d+) \+ (\d+) = (\d+)$/;

/** The signed numbers in a line of text: "Ant at −14. Beetle at 6" → ["−14", "6"]; "+14" → "14". */
function signedNumbersIn(text: string): string[] {
  const out: string[] = [];
  const re = /(^|[^\d.])([+−-]?)(\d+)(?![\d.])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out.push((m[2] === '−' || m[2] === '-' ? '−' : '') + m[3]);
  return out;
}

export function laterIntegerFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<ExprScene> | null {
  // Trap lessons: the lesson crosses out its own working.
  if (beats.some((b) => (b.board ?? []).some((op) => op.op === 'strike'))) return null;
  const answered = answeredAt(beats);
  const writes = writesOf(beats);
  const end = answered >= 0 ? answered : beats.length - 1;
  for (const w of writes) {
    if (w.label || w.beat > end) continue;
    // The first line its beat writes, on a beat that asks nothing.
    if (writes.find((x) => x.beat === w.beat) !== w || beats[w.beat].ask) continue;
    const lesson = gapAt(questionId, beats, correctOptionText, writes, w, answered)
      ?? movesAt(questionId, beats, correctOptionText, writes, w, answered);
    if (lesson) return lesson;
  }
  return null;
}

/** Every line written from `w` up to the end of beat `last`. */
function writtenThrough(writes: Written[], w: Written, last: number): Written[] {
  return writes.filter((x) => (x.beat > w.beat || (x.beat === w.beat && x.op >= w.op)) && x.beat <= last);
}

/** The scene ends on the key, or hands back to the lesson's own ending after beat `reached`. */
function endOrHandBack(
  beats: TeachBeat[],
  scene: ExprScene,
  w: Written,
  keyed: boolean,
  reached: number,
  answered: number,
): LivingLesson<ExprScene> | null {
  const at = { beat: w.beat, op: w.op };
  if (keyed) return assembleLesson(beats, scene, at);
  if (reached >= beats.length - 1) return null;
  if (answered >= 0 && answered <= reached) return null;
  return assembleLesson(beats, scene, at, reached);
}

/** A gap through 0 written "A + B = C" at `w`. */
function gapAt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  writes: Written[],
  w: Written,
  answered: number,
): LivingLesson<ExprScene> | null {
  const m = GAP_LINE.exec(w.text.trim());
  if (!m) return null;
  const [, a, b, c] = m;
  if (Number(a) === 0 || Number(b) === 0 || Number(a) + Number(b) !== Number(c)) return null;
  // The lesson shows these are the distances of −A and B from 0.
  const minus = new RegExp(`^${b} − \\(−${a}\\) = ${c}$`);
  const writesMinus = writes.some((x) => minus.test(x.text.replace(/-/g, '−').trim()));
  const labelled = writes.some((x) => x.label && (x.beat < w.beat || (x.beat === w.beat && x.op < w.op))
    && signedNumbersIn(x.text).includes('−' + a) && signedNumbersIn(x.text).includes(b));
  const throughZero = /\bto (0|zero)\b/.test(beats[w.beat].say);
  if (!writesMinus && !(labelled && throughZero)) return null;

  const value = R.q(Number(c));
  const keyed = keyedPlainly(correctOptionText, value);
  const scene = buildGapScene({ id: questionId, low: '−' + a, high: b, ...(keyed ? {} : { reach: true }) });
  if (!scene || exprProblems(scene).length > 0) return null;
  // The scene stands in for every line written in its beat: the gap, and its take-away form.
  const lines = new Set([w.text.trim(), `${b} − (−${a}) = ${c}`]);
  if (!writtenThrough(writes, w, w.beat).every((x) => lines.has(x.text.replace(/-/g, '−').trim()))) return null;
  return endOrHandBack(beats, scene, w, keyed, w.beat, answered);
}

/** A run of moves starting at `w`, with a negative number in it. */
function movesAt(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  writes: Written[],
  w: Written,
  answered: number,
): LivingLesson<ExprScene> | null {
  const from = writes.indexOf(w);
  const parts: string[] = [];
  const values: Q[] = [];
  const lineBeats: number[] = [];
  const nums: Q[] = [];
  let at: Q | null = null;
  for (let i = from; i < writes.length; i++) {
    const x = writes[i];
    if (x.label) break;
    const mm = MOVE.exec(x.text.replace(/-/g, '−').trim());
    if (!mm) break;
    let a: Q;
    let b: Q;
    let c: Q;
    try {
      a = numValue(mm[1]);
      b = numValue(mm[3]);
      c = numValue(mm[4]);
    } catch {
      break;
    }
    if (at && !R.eq(a, at)) break;
    // A run does not go on past a beat that asks something.
    const prevBeat = lineBeats.length > 0 ? lineBeats[lineBeats.length - 1] : x.beat;
    if (beats.slice(prevBeat + 1, x.beat + 1).some((bt) => bt.ask)) break;
    // The lesson's own line must be true.
    if (!R.eq(mm[2] === '+' ? R.add(a, b) : R.sub(a, b), c)) return null;
    if (!at) {
      parts.push(mm[1].startsWith('(') ? mm[1].slice(1, -1) : mm[1]);
      nums.push(a);
    }
    parts.push(mm[2], mm[3].startsWith('−') ? `(${mm[3]})` : mm[3]);
    nums.push(b, c);
    values.push(c);
    lineBeats.push(x.beat);
    at = c;
    const op = (beats[x.beat].board ?? [])[x.op];
    if (op && op.op === 'write' && op.tone === 'answer') break;
  }
  if (values.length === 0) return null;
  const keyedAll = keyedPlainly(correctOptionText, values[values.length - 1]);
  // Not ending on the key: only the lines before the beat where the lesson writes its answer.
  let n = values.length;
  if (!keyedAll && answered >= 0) n = lineBeats.filter((bt) => bt < answered).length;
  if (n < 1) return null;
  const start = parts.slice(0, 1 + 2 * n).join(' ');
  if (!nums.slice(0, 1 + 2 * n).some((v) => R.sign(v) < 0)) return null;
  const reached = lineBeats[n - 1];
  const keyed = keyedAll && n === values.length;
  const say = n === 1
    ? `Let us do this one with hops on the number line.`
    : `Let us write all the moves in one line, and make them one at a time.`;
  const scene = buildExpressionScene({ id: questionId, start, integers: true, scale: true, ...(keyed ? {} : { reach: true }), firstSay: say });
  if (!scene || !scene.numberLine || exprProblems(scene).length > 0) return null;
  // Every line of the ladder is a running value the lesson itself wrote.
  const solving = scene.lines.filter((l) => (l.kind ?? 'solve') === 'solve');
  const leftValues = solving.map((l) => (l.tokens[0]?.kind === 'num' ? numValue(l.tokens[0].text) : null));
  const split = scene.lines.some((l) => l.kind === 'split');
  if (split) {
    // A single move split to make zero: "0 + 3" and then the lesson's own value.
    if (n !== 1 || !leftValues[leftValues.length - 1] || !R.eq(leftValues[leftValues.length - 1] as Q, values[0])) return null;
  } else if (leftValues.length !== n || !leftValues.every((v, i) => v && R.eq(v, values[i]))) return null;
  // The scene stands in for every line the lesson writes from its start to where it hands back.
  if (writtenThrough(writes, w, reached).length !== n) return null;
  return endOrHandBack(beats, scene, w, keyed, reached, answered);
}

// ── Compare scenes: the greatest, the least, or a statement, by place on the line ──
//
// The question lists the numbers in its first label ("Greatest:  −9,  −4,  −6,  −12",
// "Coldest:  −1°C,  −10°C,  2°C,  0°C"), or the keyed answer is a statement about two numbers
// ("−5 < −2"). The lesson must itself put them on a number line: it writes a piece of the line
// (numbers that grow left to right) holding every one of them. The scene starts at the first
// line the lesson writes after the question's own lines (on a beat that asks nothing) and ends
// on the keyed answer, so every line the lesson writes from there to its answer must be a piece
// of the number line, the scene's own order line, or the answer itself (naming only the listed
// numbers or 0). Lessons that cross out lines before their answer get no scene.

/** The question's words for the greatest and the least of a list. */
const COMPARE_WORDS: Record<string, 'greatest' | 'least'> = {
  greatest: 'greatest', largest: 'greatest', biggest: 'greatest', highest: 'greatest', warmest: 'greatest', hottest: 'greatest',
  least: 'least', smallest: 'least', lowest: 'least', coldest: 'least',
};

/** "−12   −9   −6   −4   0", "−10 < −1 < 0 < 2": numbers that grow from left to right. */
function pieceOfLine(text: string): number[] | null {
  if (/[a-zA-Z]/.test(text.replace(/°C/g, ''))) return null;
  if (!/^[\s−\-\d<°C]+$/.test(text)) return null;
  const nums = signedNumbersIn(text).map((t) => Number(t.replace('−', '-')));
  if (nums.length < 2 || nums.some((v, i) => i > 0 && v <= nums[i - 1])) return null;
  return nums;
}

export function compareFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<ExprScene> | null {
  const writes = writesOf(beats);
  const answered = answeredAt(beats);
  if (answered < 0 || writes.length === 0) return null;
  // Trap lessons: lines crossed out before the answer.
  if (beats.slice(0, answered + 1).some((b) => (b.board ?? []).some((op) => op.op === 'strike'))) return null;
  const given = writes[0];
  if (!given.label) return null;

  let numbers: string[];
  let ask: 'greatest' | 'least' | 'statement';
  let word: string | undefined;
  let statement: string | undefined;
  const listed = /^\s*([A-Za-z]+)\s*:\s*(.+)$/.exec(given.text);
  const keyStatement = /^\s*([−-]?\d+)\s*([<>])\s*([−-]?\d+)\s*$/.exec(correctOptionText);
  if (listed && COMPARE_WORDS[listed[1].toLowerCase()]) {
    const items = listed[2].split(',').map((x) => x.trim());
    const units = items.map((x) => /°C$/.test(x));
    if (units.some((u) => u !== units[0])) return null;
    if (!items.every((x) => /^[−-]?\d+(\s*°C)?$/.test(x))) return null;
    numbers = items.map((x) => x.replace(/\s*°C$/, '').replace('-', '−'));
    word = listed[1].toLowerCase();
    ask = COMPARE_WORDS[word];
    const vals = numbers.map((x) => numValue(x));
    const extreme = vals.reduce((m, v) => ((ask === 'least' ? R.cmp(v, m) < 0 : R.cmp(v, m) > 0) ? v : m));
    if (!keyedPlainly(correctOptionText, extreme)) return null;
  } else if (keyStatement) {
    numbers = [keyStatement[1].replace('-', '−'), keyStatement[3].replace('-', '−')];
    ask = 'statement';
    statement = `${numbers[0]} ${keyStatement[2]} ${numbers[1]}`;
  } else return null;

  // The scene starts at the first line written after the question's own lines.
  const w = writes.find((x) => x.beat > given.beat);
  if (!w || w.beat > answered || beats[w.beat].ask) return null;
  const values = numbers.map((x) => Number(x.replace('−', '-')));
  const rest = writes.filter((x) => (x.beat > w.beat || (x.beat === w.beat && x.op >= w.op)) && x.beat <= answered);
  // The lesson puts them on a number line itself.
  if (!rest.some((x) => { const p = pieceOfLine(x.text); return !!p && values.every((v) => p.includes(v)); })) return null;

  const scene = buildCompareScene({ id: questionId, numbers, ask, ...(word && word !== ask ? { word } : {}), ...(statement ? { statement } : {}) });
  if (!scene || exprProblems(scene).length > 0) return null;
  // Every line from the start to the answer: a piece of the line, the order line, or the answer.
  const allowed = new Set([...values, 0]);
  const ok = rest.every((x) => {
    if (pieceOfLine(x.text)) return true;
    if (x.text.trim() === scene.lines[1].text) return true;
    const op = (beats[x.beat].board ?? [])[x.op];
    return op && op.op === 'write' && op.tone === 'answer' && signedNumbersIn(x.text).every((t) => allowed.has(Number(t.replace('−', '-'))));
  });
  if (!ok) return null;
  return assembleLesson(beats, scene, { beat: w.beat, op: w.op });
}

// ── Grade 4: values put in for letters, worked out part by part ──────────────
//
// Grade 4 lessons give the letters' values and the expression with letters as labels
// ("a = 3, b = 5" and "6b − 4a"), then work it out one part at a time ("6 × 5 = 30",
// "4 × 3 = 12", "30 − 12 = 18") instead of writing the line with the values in. The scene puts
// the values in and works the line out on the ladder, starting at the lesson's first line of
// working, and ending on the keyed answer. It is made only when the scene stands in for every
// line the lesson writes from there to its answer: each is one of the ladder's jobs ("6 × 5 =
// 30"), one of its lines, or a sum done in the head on the way to a job written in the same beat
// ("5 × 10 + 5 × 3 = 50 + 15 = 65" beside "5 × 13 = 65"), every part of it true. Letters whose
// values come from the others ("q = 2p + 1") are worked out by the lesson's own lines before the
// scene starts (each line exactly that expression with the values in, coming to that value).
// A lesson that crosses out lines before its answer is a trap lesson: no scene.

/**
 * The letters expression as the board reads it: Grade 4 lessons write "2a/3" and "(a + 12)/3"
 * for divided by, and "4(a + b)" for times a bracket. Null when it is not one.
 */
function lettersLine(text: string): string | null {
  const t = text.trim()
    .replace(/\s*\/\s*/g, ' ÷ ')
    .replace(/(\d|[a-zA-Z]|\))\s*\(/g, '$1 × (');
  if (/=/.test(t) || !MATHS_ONLY.test(t) || !/[a-zA-Z]/.test(t)) return null;
  return tidyOrNull(t);
}

/** "a op b = r" (or a chain "a op b = c = r") with every part worth the same: its value, or null. */
function trueChain(text: string): Q | null {
  const parts = boardSigns(text).split('=').map((p) => p.trim());
  if (parts.length < 2 || parts.some((p) => !p)) return null;
  try {
    const values = parts.map((p) => evaluateText(p));
    return values.every((v) => R.eq(v, values[0])) ? values[0] : null;
  } catch {
    return null;
  }
}

function valuesInFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  if (!keyedOneNumber(correctOptionText)) return null;
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  if (beats.slice(0, answered + 1).some((b) => (b.board ?? []).some((op) => op.op === 'strike'))) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const working = writes.filter((w) => !w.label);
  if (working.length === 0) return null;

  // The labels before the working: one expression with letters, and the letters' values.
  const firstWork = working[0];
  const before = writes.filter((w) => w.label && (w.beat < firstWork.beat || (w.beat === firstWork.beat && w.op < firstWork.op)));
  const forms = Array.from(new Set(before.map((w) => lettersLine(w.text)).filter((f): f is string => !!f)));
  if (forms.length !== 1) return null;
  const letters = forms[0];
  const givens = givensOf(before.map((w) => w.text));
  if (!givens) return null;
  const start = substituted(letters, givens.given);
  if (!start || opCount(start) < 2) return null;

  // The lesson works out the derived letters first: each such line is that letter's expression
  // with the values in, coming to its value. The scene starts at the first line after them.
  // A "/" or a number next to a bracket is read as ÷ or ×: the lesson must say so before the scene.
  const raw = before.filter((w) => lettersLine(w.text) === letters).map((w) => w.text).join(' ');
  const saidBefore = (upTo: number) => beats.slice(0, upTo + 1).map((b) => b.say).join(' ');

  const derivedLines = new Map<string, Q>();
  for (const d of givens.derived) {
    const own = substituted(d.expr, givens.given);
    if (own) derivedLines.set(own, R.parseDecimal(givens.given[d.letter]));
  }
  let k = 0;
  while (k < working.length) {
    const eq = equationOf(boardSigns(working[k].text));
    const left = eq ? tidyOrNull(eq.left) : null;
    const v = left ? derivedLines.get(left) : undefined;
    if (!eq || !v || !R.eq(v, eq.right)) break;
    k++;
  }
  if (k !== givens.derived.length || k >= working.length) return null;
  const atW = working[k];
  // A derived letter worked out in the beat the scene starts in would be skipped.
  if (k > 0 && working[k - 1].beat === atW.beat) return null;

  if (raw.includes('/') && !/\bdivided by\b/.test(saidBefore(atW.beat - 1))) return null;
  if (/(\d|[a-zA-Z]|\))\s*\(/.test(raw) && !/\btimes\b/.test(saidBefore(atW.beat - 1))) return null;
  const givenSaid = valuesSaid(beats.slice(0, atW.beat), givens.given);
  const scene = buildExpressionScene({
    id: questionId,
    start,
    letters,
    given: givens.given,
    ...(givens.derived.length > 0 ? { derived: givens.derived } : {}),
    ...(givenSaid ? { givenSaid } : {}),
  });
  if (!scene || scene.numberLine || exprProblems(scene).length > 0) return null;
  const value = numValue(scene.value);
  if (!keyedExactly(correctOptionText, value)) return null;

  // The scene stands in for every line from its start to the lesson's answer.
  const ladder = new Set(scene.lines.filter((l) => l.kind !== 'check').map((l) => l.text));
  const jobs = new Map<string, Q>();
  for (const l of scene.lines) {
    if (l.kind === 'check') continue;
    for (const f of l.frames) {
      for (const n of f.notes ?? []) {
        const made = l.tokens.find((t) => t.id === n.at);
        if (made && made.kind === 'num') jobs.set(`${n.text} = ${made.text}`, numValue(made.text));
      }
    }
  }
  const rest = working.slice(k);
  const jobIn = (beat: number) => rest.filter((x) => x.beat === beat).map((x) => jobs.get(boardSigns(x.text))).filter((v): v is Q => !!v);
  const covered = rest.every((x) => {
    const t = boardSigns(x.text);
    if (jobs.has(t)) return true;
    const left = tidyOrNull(t.split('=')[0].trim());
    if (left && ladder.has(left) && (!t.includes('=') || trueChain(t))) return true;
    // A sum done in the head, on the way to a job written in the same beat.
    const v = trueChain(t);
    return !!v && jobIn(x.beat).some((j) => R.eq(j, v));
  });
  if (!covered) return null;
  return assembleLesson(beats, scene, { beat: atW.beat, op: atW.op });
}

// ── Grade 4, Release 4.3: options in parts, sign boxes, restated runs, parts ──
//
// Tried only for Grade 4 questions (grade4More), after every way above, so no scene served
// before changes. Each scene is built by the generator and passes every truth rule (./checks.ts):
// rule 14 for an option or a sign box, 15 for a run, 20 for parts.

/** The scene's ladder: its lines (not the check) and its jobs ("6 × 5 = 30" → 30). */
function ladderJobs(scene: ExprScene): { ladder: Set<string>; jobs: Map<string, Q> } {
  const ladder = new Set(scene.lines.filter((l) => l.kind !== 'check').map((l) => l.text));
  const jobs = new Map<string, Q>();
  for (const l of scene.lines) {
    if (l.kind === 'check') continue;
    for (const f of l.frames) {
      for (const n of f.notes ?? []) {
        const made = l.tokens.find((t) => t.id === n.at);
        if (made && made.kind === 'num') jobs.set(`${n.text} = ${made.text}`, numValue(made.text));
      }
    }
  }
  return { ladder, jobs };
}

/**
 * How many steps of the scene's working a line of the lesson stands for: 1 for one of the
 * ladder's jobs ("6 × 5 = 30"), k − 1 for a true chain of k parts each of which is a line of the
 * ladder ("2 + 3 × 2 = 2 + 6"), 0 when the scene does not stand in for it.
 */
function stepsStoodFor(text: string, ladder: Set<string>, jobs: Map<string, Q>): number {
  const t = boardSigns(text);
  if (jobs.has(t)) return 1;
  const parts = t.split('=').map((p) => p.trim());
  if (parts.length < 2 || !trueChain(t)) return 0;
  return parts.every((p) => { const x = tidyOrNull(p); return !!x && ladder.has(x); }) ? parts.length - 1 : 0;
}

/**
 * Where the lesson works out the scene's line itself, in its own lines: from the first line of a
 * beat, a block of lines the scene stands in for, every one of them (at least two steps in all),
 * up to the end of the beat that writes "= value". Only lines before the lesson's answer beat.
 */
function workedInBlock(
  beats: TeachBeat[],
  writes: Written[],
  scene: ExprScene,
  value: Q,
  answered: number,
): { at: { beat: number; op: number }; reached: number } | null {
  const { ladder, jobs } = ladderJobs(scene);
  const steps = (w: Written) => (w.label ? 0 : stepsStoodFor(w.text, ladder, jobs));
  for (let i = 0; i < writes.length; i++) {
    const w = writes[i];
    if (w.beat >= answered) break;
    if (writes.findIndex((x) => x.beat === w.beat) !== i || steps(w) === 0) continue;
    let count = 0;
    for (let j = i; j < writes.length && writes[j].beat < answered; j++) {
      const x = writes[j];
      const n = steps(x);
      if (n === 0) break;
      count += n;
      const endsBeat = j + 1 >= writes.length || writes[j + 1].beat !== x.beat;
      if (endsBeat && reaches(value)(boardSigns(x.text)) && count >= 2) return { at: { beat: w.beat, op: w.op }, reached: x.beat };
    }
  }
  return null;
}

/** The lesson crosses out a line before its answer: a trap lesson. */
function struckBefore(beats: TeachBeat[], answered: number): boolean {
  return beats.slice(0, answered + 1).some((b) => (b.board ?? []).some((op) => op.op === 'strike'));
}

/**
 * The keyed option is an expression with letters ("5a + 3b", the one "which has the value 21 when
 * a = 3 and b = 2"), and the lesson works it out part by part ("5 × 3 = 15", "3 × 2 = 6",
 * "15 + 6 = 21") after trying other options. The scene puts the values in and works it out,
 * standing in for every line of that working; the lesson's own ending says which option it is.
 */
function optionInParts(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  if (keyedOneNumber(correctOptionText) && !/[+−×÷*/=()-]/.test(correctOptionText.trim().replace(/^[−-]/, ''))) return null;
  const writes = writesOf(beats);
  const answered = answeredAt(beats);
  if (answered < 0 || struckBefore(beats, answered)) return null;
  const labels = writes.filter((w) => w.label && w.beat <= answered).map((w) => w.text);
  const working = writes.filter((w) => !w.label && w.beat <= answered).map((w) => w.text);
  const plan = claimPlan(correctOptionText, labels, working);
  if (!plan || plan.claim.kind !== 'option' || !plan.letters || !plan.givens || plan.givens.derived.length > 0) return null;
  const { letters, givens } = plan;
  const make = (givenSaid: boolean) => {
    const made = buildExpressionScene({
      id: questionId, start: plan.start, ringSay: plan.ringSay, claim: plan.claim,
      letters, given: givens.given, ...(givenSaid ? { givenSaid } : {}),
    });
    return !made || made.numberLine || exprProblems(made).length > 0 ? null : made;
  };
  const probe = make(false);
  if (!probe) return null;
  const block = workedInBlock(beats, writes, probe, numValue(probe.value), answered);
  if (!block) return null;
  const scene = make(valuesSaid(beats.slice(0, block.at.beat), givens.given));
  if (!scene) return null;
  return assembleLesson(beats, scene, block.at, block.reached);
}

/** A keyed sign for a box: "<", ">" or "=". */
const SIGN_KEY = /^\s*([<>=])\s*$/;

/**
 * "Which sign goes in the box? 18 × 18 + 24 □ 17 × 19 + 30": the scene works out the part before
 * the box (with the values put in for any letters), standing in for every line of the lesson's
 * own working of it, and hands back; the lesson's own ending works out the other side and
 * compares. The keyed sign must be true of the two parts.
 */
function signBoxFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  const key = SIGN_KEY.exec(correctOptionText);
  if (!key) return null;
  const sign = key[1] as '<' | '>' | '=';
  const writes = writesOf(beats);
  const answered = answeredAt(beats);
  if (answered < 0 || struckBefore(beats, answered)) return null;
  const template = writes.find((w) => w.beat < answered && (w.text.match(BOXES) ?? []).length === 1);
  if (!template) return null;
  const [leftRaw, rightRaw] = template.text.split(BOXES).map((p) => boardSigns(p));
  const lettered = /[a-zA-Z]/.test(leftRaw + rightRaw);
  let start: string | null;
  let right: string | null;
  let letters: string | null = null;
  let given: Record<string, string> | undefined;
  if (lettered) {
    letters = lettersLine(leftRaw);
    const rightLetters = lettersLine(rightRaw);
    const before = writes.filter((w) => w.label && w.beat < answered && w !== template).map((w) => w.text);
    const givens = givensOf(before);
    if (!letters || !rightLetters || !givens || givens.derived.length > 0) return null;
    given = givens.given;
    start = substituted(letters, given);
    right = substituted(rightLetters, given);
  } else {
    start = tidyOrNull(leftRaw);
    right = tidyOrNull(rightRaw);
  }
  if (!start || !right || opCount(start) < 2) return null;
  let l: Q;
  let r: Q;
  try {
    l = evaluateText(start);
    r = evaluateText(right);
  } catch {
    return null;
  }
  const c = R.cmp(l, r);
  if ((c < 0 ? '<' : c > 0 ? '>' : '=') !== sign) return null;
  const make = (givenSaid: boolean) => {
    const made = buildExpressionScene({
      id: questionId,
      start: start as string,
      ...(letters && given ? { letters, given, ...(givenSaid ? { givenSaid } : {}) } : {}),
      claim: { kind: 'box', template: template.text.trim(), sign },
      reach: true,
      firstSay: 'Let us work out the left side first, one step at a time.',
      ringSay: (v) => `So the left side comes to ${v}.`,
    });
    return !made || made.numberLine || exprProblems(made).length > 0 ? null : made;
  };
  const probe = make(false);
  if (!probe) return null;
  const block = workedInBlock(beats, writes, probe, numValue(probe.value), answered);
  if (!block || block.reached >= beats.length - 1) return null;
  const scene = make(!!given && valuesSaid(beats.slice(0, block.at.beat), given));
  if (!scene) return null;
  return assembleLesson(beats, scene, block.at, block.reached);
}

/** A step written without its result: "3912 − 2198". */
const BARE_STEP = /^(\d+(?:\.\d+)?) ([+−×÷]) (\d+(?:\.\d+)?)$/;

/**
 * A run in which the lesson first writes a step without its result and then, as its next line,
 * the same step with its result ("3912 − 2198", then "3912 − 2198 = 1714"): the first of the two
 * is passed over, and the run is read as before (rule 15 checks every step).
 */
function restatedRunFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  const all = writesOf(beats);
  const kept = all.filter((w, i) => {
    const next = all[i + 1];
    return !(!w.label && BARE_STEP.test(w.text.trim()) && next && !next.label && next.text.trim().startsWith(`${w.text.trim()} = `));
  });
  if (kept.length === all.length) return null;
  return runOf(questionId, beats, correctOptionText, kept);
}

/**
 * Steps that come together from parts: the lesson's first lines of maths are single steps, each
 * starting from plain numbers or from the results of earlier steps, and at least one brings two
 * results together ("11 × 12 = 132", "6 × 20 = 120", "132 + 120 = 252"). The scene writes them as
 * one line ("11 × 12 + 6 × 20") and works it out; every line of its ladder is one of the lesson's
 * steps, in order (rule 20). A plain run of steps is left to the run above, and steps with no
 * times or divide to the bar and place boards.
 */
function partsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<ExprScene> | null {
  if (!keyedOneNumber(correctOptionText)) return null;
  const answered = answeredAt(beats);
  const writes = writesOf(beats);
  const first = writes.find((w) => !w.label);
  if (!first) return null;
  if (answered >= 0 && first.beat > answered) return null;
  if (beats.some((b) => (b.board ?? []).some((op) => op.op === 'strike'))) return null;

  // Numbers the question gives (its given lines and labels before the steps).
  const givenNums = new Set(writes.filter((w) => w.label && (w.beat < first.beat || (w.beat === first.beat && w.op < first.op)))
    .flatMap((w) => numbersIn(w.text)));
  const steps: string[] = [];
  const stepBeats: number[] = [];
  const pending: Array<{ value: Q; expr: string; rank: number }> = [];
  const made: Q[] = [];
  const leaves: Q[] = [];
  let joins = 0;
  for (let i = writes.indexOf(first); i < writes.length; i++) {
    const w = writes[i];
    if (w.label) break;
    const m = STEP.exec(w.text.trim());
    if (!m) break;
    const [, a, op, b, c] = m;
    let va: Q;
    let vb: Q;
    let vc: Q;
    try {
      va = R.parseDecimal(a);
      vb = R.parseDecimal(b);
      vc = R.parseDecimal(c);
      if (!R.eq(apply(va, op as '+', vb), vc)) return null;
    } catch {
      return null;
    }
    // The lesson checking, going back to where it was: a step that makes again a result a step
    // has already used, or a number it started from that the question does not give (a guess),
    // or that uses again a result already used. The steps stop before it.
    const isPending = (v: Q) => pending.some((p) => R.eq(p.value, v));
    const usedResult = (v: Q) => made.some((x) => R.eq(x, v)) && !isPending(v);
    if (usedResult(vc) || leaves.some((v) => R.eq(v, vc) && !givenNums.has(R.toNumber(v)))) break;
    if (usedResult(va) || usedResult(vb)) break;
    // The left side takes the earliest result with its value not yet used, the right side the
    // latest; a number that is no earlier result is a number of the question.
    const take = (v: Q, text: string, latest: boolean) => {
      const order = pending.map((_, j) => j);
      if (latest) order.reverse();
      for (const j of order) if (R.eq(pending[j].value, v)) return pending.splice(j, 1)[0];
      leaves.push(v);
      return { value: v, expr: text, rank: 3 };
    };
    const left = take(va, a, false);
    const right = take(vb, b, true);
    const join = left.rank < 3 && right.rank < 3;
    if (join) joins++;
    const rank = RANK[op];
    // Two parts brought together each keep their brackets ("(20 + 40) + (35 + 25)").
    const l = left.rank < rank || (join && left.rank <= rank) ? wrap(left.expr) : left.expr;
    const r = right.rank < 3 && right.rank <= rank ? wrap(right.expr) : right.expr;
    if (!l || !r) return null;
    pending.push({ value: vc, expr: `${l} ${op} ${r}`, rank });
    made.push(vc);
    steps.push(w.text.trim());
    stepBeats.push(w.beat);
    if (answered >= 0 && w.beat >= answered) break;
  }
  if (steps.length < 3 || joins === 0 || pending.length !== 1) return null;
  // Only a line that mixes times or divide with plus or minus: plain sums and differences of
  // parts are the bar and place boards' stories.
  if (!steps.some((t) => /[×÷]/.test(t))) return null;
  const start = tidyOrNull(pending[0].expr);
  if (!start) return null;
  const value = pending[0].value;
  // Working that starts from its own answer goes round in a circle (a guess, then its check),
  // unless that number is one the question gives.
  if (leaves.some((v) => R.eq(v, value)) && !givenNums.has(R.toNumber(value))) return null;

  const make = (reach: boolean) => {
    const made = buildExpressionScene({
      id: questionId, start, parts: steps, ...(reach ? { reach: true } : {}),
      firstSay: 'Let us write these steps in one line, and work it out one step at a time.',
    });
    return !made || made.numberLine || exprProblems(made).length > 0 ? null : made;
  };
  const at = { beat: first.beat, op: first.op };
  if (keyedExactly(correctOptionText, value)) {
    const scene = make(false);
    return scene ? assembleLesson(beats, scene, at) : null;
  }
  // Hand back to the lesson's own ending after the last step, when the steps are every line the
  // lesson writes up to there.
  const reached = stepBeats[stepBeats.length - 1];
  if (reached >= beats.length - 1) return null;
  if (answered >= 0 && answered <= reached) return null;
  if (writes.filter((w) => (w.beat > first.beat || (w.beat === first.beat && w.op >= first.op)) && w.beat <= reached).length !== steps.length) return null;
  const onTheWay = make(true);
  return onTheWay ? assembleLesson(beats, onTheWay, at, reached) : null;
}
