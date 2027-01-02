/**
 * The digit-test scene of the factor tree board: Living Maths for a divisibility question
 * whose "Explain it to me" lesson uses a digit rule.
 *
 * The lesson (written and checked offline) supplies what is asked; the generator
 * (digitBuild.ts) works the rule out on the digits. A Living lesson has two parts here
 * (src/lib/living/lessonParts.ts): the lesson's own beats before its working (the
 * question, the rule and its turns), played as written; then the Living scene, which ends
 * on the keyed answer.
 *
 * It is used only when every one of these holds:
 *   - the lesson's question line is "Which number is divisible by 12?" and it writes the
 *     numbers to test one by one ("3596", "1452", …), or (Grade 4) it carries the numbers
 *     itself ("Divisible by 3?  7,251  5,123  4,532  8,206"); or it is a pattern with stars,
 *     "7✻✻5 is divisible by 9 (same digit twice)" (Grade 4: "8★2★ is divisible by 9", the
 *     same digit said aloud, or a gap "7 _ 4"), and the lesson asks for the smallest
 *     or the largest digit (never both); or it is "527 × 308 + ? is divisible by 5" (or
 *     "− ?", or 10) and the lesson's first working line multiplies the last digits;
 *   - the lesson already teaches with the same digit rule (a digit sum written for 3 and 9,
 *     "last two digits" for 4, "last three digits" for 8, "1st and 3rd" for 11, even or odd
 *     for 2, 6 and 18);
 *   - or it hides digits to work out, "56✻8 is a multiple of 11", "4P27Q is divisible by 5 and
 *     by 9", "4P8: divisible by 6, NOT by 9" (digitSolve.ts), and asks for the digit, how many
 *     fit, or "P plus Q"; or it counts factors in pairs, writing "1 × 72 = 72" (or "180 = 1 ×
 *     180 = 2 × 90 …") and asking how many factors, how many in a range, how many are even,
 *     or the most equal groups with more than k in each (digitPairs.ts); Grade 4 only: how
 *     many ways ("98 = ? × ?   How many ways?", answered "3 ways"), and how many factors a
 *     square number has, counted as its lesson does ("5 × 2 − 1 = 9");
 *   - its working starts before its answer (a lesson that answers first gets no scene);
 *   - the scene's value is the keyed answer, exactly one number;
 *   - the scene passes every truth rule (digitProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { isGrade4Question } from '../expr/grade4';
import { answeredAt, assembleLesson, keyedIs, writesOf, type LivingLesson } from '../lessonParts';
import { buildDigitScene, DIGIT_DIVISORS, MISSING_DIVISORS, NUDGE_DIVISORS, type DigitSceneInput } from './digitBuild';
import type { PairsAsk } from './digitPairs';
import { SOLVE_RULES, SOLVE_SPLIT } from './digitSolve';
import { digitProblems } from './digitChecks';
import { STAR, type DigitScene } from './digitTypes';

const WHICH = /^Which number is divisible by (\d+)\?$/;
/** Grade 4 writes the numbers on the question line: "Divisible by 3?  7,251  5,123  4,532  8,206", "Divisible by 9?  5776, 5446, 6228, 5969". */
const WHICH_INLINE = /^Divisible by (\d+)\?\s+(\S.*)$/;
const NUDGE = /^(\d+) × (\d+) ([+−]) \? is divisible by (\d+)$/;
const PATTERN = new RegExp(`^([0-9${STAR}]{3,6}) is (?:divisible by|a multiple of) (\\d+)\\b(.*)$`);
/** A digit sum the lesson writes: "7 + 8 + 3 + 0 = 18", "12 + 3 + 3 = 18". */
const DIGIT_SUM = /^\d+(?: \+ \d+)+ = \d+$/;
/** Hidden digits as letters: "4P27Q is divisible by 5 and by 9". */
const TWO_RULES = new RegExp(`^([0-9PQ${STAR}]{3,6}) is divisible by (\\d+) and by (\\d+)$`);
/** "4P8: divisible by 6, NOT by 9". */
const BUT_NOT = new RegExp(`^([0-9PQ${STAR}]{3,6}): divisible by (\\d+), NOT by (\\d+)$`);
/** "more than 10, fewer than 25". */
const BETWEEN = /\bmore than (\d+),? (?:but )?fewer than (\d+)\b/i;
/** "84 chocolates, shared equally, more than 5 each" (the most groups). */
const MORE_EACH = /\bmore than (\d+) each\b/i;
/** The lesson asks for the most groups. */
const MOST = /\b(?:at most|the most|largest number|greatest number)\b/i;

/** Does the lesson teach each rule the way the solve scene uses it? */
function solveLessonUses(beats: TeachBeat[], before: number, rules: number[]): boolean {
  const upTo = beats.slice(0, before + 1);
  const said = upTo.map((b) => b.say).join(' ');
  const sums = writesOf(upTo).some((w) => DIGIT_SUM.test(w.text.trim()));
  return rules.every((r) => {
    switch (r) {
      case 2: return /\b(even|odd)\b/i.test(said);
      case 5:
      case 10: return /\blast digit\b/i.test(said);
      case 4: return /\blast two digits\b/i.test(said);
      case 8: return /\blast three digits\b/i.test(said);
      case 3:
      case 9: return sums;
      case 11: return /\b1st(?:,| and) 3rd\b/i.test(said) || /\bevery other digit\b/i.test(said);
      default: return false;
    }
  });
}

/** The numbers on a Grade 4 question line, or null: "7,251  5,123" (two spaces apart) or "5776, 5446". */
function inlineNumbers(rest: string): number[] | null {
  const parts = /\s{2,}/.test(rest) ? rest.trim().split(/\s{2,}/) : rest.trim().split(/,\s+/);
  const out: number[] = [];
  for (const p of parts) {
    if (!/^(?:\d{1,3}(?:,\d{3})+|\d{2,6})$/.test(p)) return null;
    out.push(Number(p.replace(/,/g, '')));
  }
  return out;
}

/** Is this written line a chain of factor pairs of one number ("1 × 72 = 72", "180 = 1 × 180 = 2 × 90")? Its number, or null. */
function pairChain(text: string): number | null {
  const parts = text.split(' = ').map((p) => p.trim());
  const first = parts.findIndex((p) => /^1 × \d+$/.test(p));
  if (first < 0 || parts.length < 2) return null;
  const N = Number(parts[first].split(' × ')[1]);
  for (const p of parts) {
    const m = /^(\d+) × (\d+)$/.exec(p);
    if (m ? Number(m[1]) * Number(m[2]) !== N : p !== String(N)) return null;
  }
  return N;
}

/** Does the lesson teach this divisor with the rule the scene uses? */
function lessonUses(beats: TeachBeat[], before: number, divisor: number): boolean {
  const said = beats.slice(0, before + 1).map((b) => b.say).join(' ');
  const sums = writesOf(beats).some((w) => w.beat <= before && DIGIT_SUM.test(w.text.trim()));
  switch (divisor) {
    case 2: return /\b(even|odd)\b/i.test(said);
    case 3:
    case 9: return sums;
    case 4: return /\blast two digits\b/i.test(said);
    case 8: return /\blast three digits\b/i.test(said);
    case 11: return /\b1st and 3rd\b/i.test(said);
    case 6:
    case 18: return sums && /\b(even|odd)\b/i.test(said);
    case 12: return sums && /\blast two digits\b/i.test(said);
    default: return false;
  }
}

export function digitsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<DigitScene> | null {
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat < answered);

  let input: DigitSceneInput | null = null;
  let start: { beat: number; op: number } | null = null;
  for (let i = 0; i < writes.length; i++) {
    const w = writes[i];
    const text = w.text.trim();
    const which = WHICH.exec(text);
    if (which) {
      const divisor = Number(which[1]);
      if (!DIGIT_DIVISORS.has(divisor)) return null;
      const lone = writes.slice(i + 1).filter((x) => /^\d{2,6}$/.test(x.text.trim()));
      if (lone.length < 2) return null;
      const numbers = lone.map((x) => Number(x.text.trim()));
      if (new Set(numbers).size !== numbers.length) return null;
      if (!lessonUses(beats, answered, divisor)) return null;
      input = { id: questionId, mode: 'which', divisor, numbers };
      start = { beat: lone[0].beat, op: lone[0].op };
      break;
    }
    const inline = WHICH_INLINE.exec(text);
    if (inline) {
      const divisor = Number(inline[1]);
      if (!DIGIT_DIVISORS.has(divisor)) return null;
      const numbers = inlineNumbers(inline[2]);
      if (!numbers || numbers.length < 2 || new Set(numbers).size !== numbers.length) return null;
      if (!lessonUses(beats, answered, divisor)) return null;
      // The scene starts at the lesson's first test, after the question and its rule ("Test for 3:
      // add the digits", "6 = 2 × 3"), which stay as the lesson wrote them.
      const first = beats.findIndex((b, k) => k > w.beat && k < answered && (b.board ?? []).some((op) =>
        op.op === 'strike' || (op.op === 'write' && !/^Test for\b/i.test(op.text.trim()) && !/^\d+ = \d+ × \d+$/.test(op.text.trim()))));
      if (first < 0) return null;
      input = { id: questionId, mode: 'which', divisor, numbers };
      start = { beat: first, op: 0 };
      break;
    }
    const nudge = NUDGE.exec(text);
    if (nudge) {
      const divisor = Number(nudge[4]);
      if (!NUDGE_DIVISORS.has(divisor)) return null;
      const a = Number(nudge[1]);
      const b = Number(nudge[2]);
      // The lesson teaches the same way: the last digits alone, multiplied.
      const unit = `${a % 10} × ${b % 10} = ${(a % 10) * (b % 10)}`;
      const first = writes.slice(i + 1).find((x) => x.beat > w.beat);
      if (!first || first.text.trim() !== unit) return null;
      input = { id: questionId, mode: 'nudge', divisor, factors: [a, b], direction: nudge[3] === '+' ? 'add' : 'take' };
      start = { beat: first.beat, op: first.op };
      break;
    }
    // Grade 4 writes a hidden digit as ★ ("8★2★ is divisible by 9.  ★ = ?") or a gap ("7 _ 4").
    const pattern = PATTERN.exec(text.replace(/★/g, STAR).replace(/(\d) _ (\d)/g, `$1${STAR}$2`));
    if (pattern) {
      const divisor = Number(pattern[2]);
      const stars = Array.from(pattern[1]).filter((c) => c === STAR).length;
      if (stars === 0) return null;
      // Several stars must be one digit, and the lesson must say so (on the line, or as it reads it out).
      if (stars > 1 && !/same digit/i.test(pattern[3]) && !/\bsame digit\b/i.test(beats[w.beat].say)) return null;
      const upTo = beats.slice(0, answered + 1);
      const words = [...upTo.map((b) => b.say), ...writesOf(upTo).map((x) => x.text)].join(' ');
      const small = /\bsmallest digit\b/i.test(words);
      const large = /\blargest digit\b/i.test(words);
      if (!MISSING_DIVISORS.has(divisor) || small === large) {
        // Not "try digits in order": work the one digit out with the rule (11, or one digit that fits).
        if (small || large || !SOLVE_RULES.has(divisor)) return null;
        if (!solveLessonUses(beats, answered, [divisor])) return null;
        const next = beats.findIndex((b, k) => k > w.beat && k < answered);
        if (next < 0) return null;
        input = { id: questionId, mode: 'solve', pattern: pattern[1], rules: [divisor], want: 'digit' };
        start = { beat: next, op: 0 };
        break;
      }
      if (!lessonUses(beats, answered, divisor)) return null;
      const next = writes.slice(i + 1).find((x) => x.beat > w.beat);
      if (!next) return null;
      input = { id: questionId, mode: 'missing', divisor, pattern: pattern[1], pick: small ? 'smallest' : 'largest' };
      start = { beat: next.beat, op: next.op };
      break;
    }
  }
  if (!input) {
    const found = solveOrPairs(questionId, beats, answered);
    if (!found) return null;
    input = found.input;
    start = found.start;
  }
  if (!input || !start) return null;
  // A lesson that answers before it works gets no scene.
  if (answered <= start.beat) return null;
  const scene = buildDigitScene(input);
  if (!scene) return null;
  if (!keyedIs(correctOptionText, scene.answer)) return null;
  if (digitProblems(scene).length > 0) return null;
  return assembleLesson(beats, scene, start);
}

/** Hidden letters (4P27Q) or factor pairs: the input and where the scene starts, or null. */
function solveOrPairs(questionId: string, beats: TeachBeat[], answered: number): { input: DigitSceneInput; start: { beat: number; op: number } } | null {
  const writes = writesOf(beats).filter((w) => w.beat < answered);
  const upTo = beats.slice(0, answered + 1);
  const words = [...upTo.map((b) => b.say), ...writesOf(upTo).map((x) => x.text)].join(' ');
  for (const w of writes) {
    const text = w.text.trim();
    const two = TWO_RULES.exec(text);
    const butNot = BUT_NOT.exec(text);
    if (two || butNot) {
      const pattern = (two ?? butNot)![1];
      if (!/\d/.test(pattern)) return null;
      const holes = Array.from(new Set(Array.from(pattern).filter((c) => !/\d/.test(c))));
      const sum = holes.length === 2 && new RegExp(`\\b${holes[0]} (?:plus|\\+) ${holes[1]}\\b`).test(words);
      const count = /\bhow many\b/i.test(words);
      if (sum === count) return null;
      const want = sum ? 'sum' : 'count';
      let input: DigitSceneInput;
      let rules: number[];
      if (two) {
        rules = [Number(two[2]), Number(two[3])];
        input = { id: questionId, mode: 'solve', pattern, rules, want };
      } else {
        const composite = Number(butNot![2]);
        rules = SOLVE_SPLIT[composite] ?? [];
        if (rules.length === 0) return null;
        input = { id: questionId, mode: 'solve', pattern, rules: [], composite, not: Number(butNot![3]), want };
      }
      if (!solveLessonUses(beats, answered, rules)) return null;
      const next = beats.findIndex((b, k) => k > w.beat && k < answered);
      if (next < 0) return null;
      return { input, start: { beat: next, op: 0 } };
    }
    const N = pairChain(text);
    if (N !== null) {
      if (!/\bpairs?\b/i.test(upTo.map((b) => b.say).join(' '))) return null;
      const before = writes.filter((x) => x.beat < w.beat || (x.beat === w.beat && x.op < w.op)).map((x) => x.text);
      const range = before.map((x) => BETWEEN.exec(x)).find((m) => m);
      let ask: PairsAsk | null = null;
      if (range) ask = { kind: 'between', above: Number(range[1]), below: Number(range[2]) };
      else if (before.some((x) => /\bhow many are even\b/i.test(x) || new RegExp(`\\bhow many factors of ${N} are even\\b`, 'i').test(x))) ask = { kind: 'even' };
      else if (writesOf(upTo).some((x) => new RegExp(`^${N} has \\d+ factors$`).test(x.text.trim()))) ask = { kind: 'count' };
      else if (
        isGrade4Question(questionId)
        && before.some((x) => new RegExp(`^${N} = \\? × \\?\\s+How many ways\\?$`).test(x.trim()))
        && writesOf(upTo).some((x) => /^\d+ ways$/.test(x.text.trim()))
      ) ask = { kind: 'ways' };
      else {
        // The most groups, each more than k: only when the lesson itself shares N out by the
        // answer ("84 ÷ 14 = 6" or "84 ÷ 6 = 14") before or where it answers.
        const each = before.map((x) => MORE_EACH.exec(x)).find((m) => m);
        if (each && MOST.test(upTo.map((b) => b.say).join(' '))) {
          const more = Number(each[1]);
          let g = 0;
          for (let d = 1; d <= N; d++) if (N % d === 0 && N / d > more) g = d;
          const lines = writesOf(upTo).map((x) => x.text.trim());
          if (g > 1 && (lines.includes(`${N} ÷ ${g} = ${N / g}`) || lines.includes(`${N} ÷ ${N / g} = ${g}`))) ask = { kind: 'most', more };
        }
      }
      if (!ask) return null;
      // Grade 4 counts a square number's factors as its lesson does: the pairs, 2 each, less 1
      // ("5 × 2 − 1 = 9"); only when the lesson writes that very line.
      const r = Math.round(Math.sqrt(N));
      const squareCount = isGrade4Question(questionId) && ask.kind === 'count' && r * r === N
        && writesOf(upTo).some((x) => {
          const m = /^(\d+) × 2 − 1 = (\d+)$/.exec(x.text.trim());
          return !!m && Number(m[1]) * 2 - 1 === Number(m[2]);
        });
      return { input: { id: questionId, mode: 'pairs', n: N, ask, ...(squareCount ? { square: true } : {}) }, start: { beat: w.beat, op: w.op } };
    }
  }
  return null;
}
