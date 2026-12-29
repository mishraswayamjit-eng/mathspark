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
import type { ExprScene, ExprToken } from './types';
import { buildExpressionScene, type ExprSceneInput } from './build';
import { exprProblems } from './checks';
import { apply, evaluate, evaluateText, lineText, numText, numValue, readExpression } from './tokens';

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
): LivingLesson<ExprScene> | null {
  const lesson = anyExprLesson(questionId, beats, correctOptionText, node);
  if (lesson && node === 'gr5_squares' && lesson.scene.lines[0].tokens.filter((t) => t.kind === 'sq').length < 2) return null;
  return lesson;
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
  return claimFromLesson(questionId, beats, correctOptionText)
    ?? lateFromLesson(questionId, beats, correctOptionText)
    ?? runFromLesson(questionId, beats, correctOptionText);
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
  const answered = answeredAt(beats);
  const writes = writesOf(beats);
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

  const scene = buildExpressionScene({
    id: questionId, start, run: steps,
    firstSay: 'Let us write these steps in one line, and work it out one step at a time.',
  });
  if (!scene || scene.numberLine || exprProblems(scene).length > 0) return null;

  const at = { beat: first.beat, op: first.op };
  if (keyedExactly(correctOptionText, prev)) return assembleLesson(beats, scene, at);
  // Hand back to the lesson's own ending after the run's last step.
  const reached = stepBeats[stepBeats.length - 1];
  if (!keyedOneNumber(correctOptionText) || reached >= beats.length - 1) return null;
  if (answered >= 0 && answered <= reached) return null;
  return assembleLesson(beats, scene, at, reached);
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
