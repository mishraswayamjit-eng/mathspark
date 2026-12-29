/**
 * The prime-rows scene of the factor tree board (rowsTypes.ts): Living Maths for a
 * question whose "Explain it to me" lesson finds the HCF or LCM of three or four numbers
 * with prime factors, or of two numbers that the tree and Venn refuse (too many shared
 * primes for the Venn's middle). It is tried after the trees and the digit tests, so a
 * question either of them teaches never reaches it.
 *
 * The lesson (written and checked offline) supplies the numbers and what is asked; the
 * generator (rowsBuild.ts) works out the rows, what is shared and the checks. A Living
 * lesson has three parts (src/lib/living/lessonParts.ts): the lesson's own beats before its
 * working (the story, "factor or multiple?"), the Living scene, and, when the question asks
 * for more than the HCF or LCM ("12 bags, 11 toffees in each", "1:30 a.m.", the cost of the
 * packets), the lesson's own beats from where it writes that value.
 *
 * It is used only when every one of these holds:
 *   - the lesson names what it finds and the numbers ("Find the HCF of 180, 240 and 300",
 *     "LCM of 12, 36 and 120 = ?"), or it writes a prime line for each of two to four numbers
 *     and talks about exactly one of the H C F and the L C M;
 *   - it writes a prime line for every one of those numbers, and none for any other number,
 *     before its answer; its primes agree with ours; its working starts before its answer;
 *   - it writes the value itself ("2 × 2 × 3 = 12", "LCM = 120", "24 × 5 = 120") before or
 *     where it answers;
 *   - the scene ends on the keyed answer only when the keyed answer is that one number and
 *     the lesson answers where (or just after) it writes the value; otherwise the lesson's
 *     own ending takes over from the value (so "₹60" for 12 packets at ₹5 is never ended on
 *     an HCF of 60 grams);
 *   - the scene passes every truth rule (rowsProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, beatWriting, close, keyedIs, numbersIn, writesOf, type LivingLesson } from '../lessonParts';
import { buildRowsScene } from './rowsBuild';
import { rowsProblems } from './rowsChecks';
import { isPrime, product } from './primes';
import type { RowsScene } from './rowsTypes';

/** "HCF of 180, 240 and 300", "LCM of 12, 15, 20 and 54", "HCF of 360 and 504". */
const GOAL = /\b(HCF|LCM|GCD|H\.C\.F\.|L\.C\.M\.)\s+of\s+((?:\d+,\s*){0,2}\d+\s+and\s+\d+)\b/;

/** A prime line the lesson writes: "56 = 2 × 2 × 2 × 7", "5 = 5 (prime)". */
const PRIME_LINE = /^(\d+)\s*=\s*(\d+(?:\s*×\s*\d+)*)\s*(\(prime\))?$/;

type Want = 'hcf' | 'lcm';

interface PrimeLine {
  beat: number;
  number: number;
  primes: number[];
}

function primeLines(beats: TeachBeat[]): PrimeLine[] {
  const out: PrimeLine[] = [];
  for (const w of writesOf(beats)) {
    const m = PRIME_LINE.exec(w.text.trim());
    if (!m) continue;
    const primes = m[2].split('×').map((s) => Number(s.trim()));
    const number = Number(m[1]);
    if (primes.every(isPrime) && product(primes) === number && (primes.length > 1 || m[3])) out.push({ beat: w.beat, number, primes });
  }
  return out;
}

function wantOf(w: string): Want | null {
  const c = w.replace(/\./g, '').toUpperCase();
  return c === 'HCF' || c === 'GCD' ? 'hcf' : c === 'LCM' ? 'lcm' : null;
}

/** Does this beat write a prime line, or draw a factor tree, for one of the numbers? */
function primeWork(beat: TeachBeat, numbers: number[]): boolean {
  return (beat.board ?? []).some((op) => {
    if (op.op === 'figure') return op.spec.kind === 'factorTree' && numbers.includes(Number((op.spec as { number?: unknown }).number));
    if (op.op !== 'write') return false;
    const m = PRIME_LINE.exec(op.text.trim());
    return !!m && numbers.includes(Number(m[1]));
  });
}

/** The first board op in a beat that is working: a line or a figure. */
function works(beat: TeachBeat): number {
  return (beat.board ?? []).findIndex((op) => op.op === 'write' || op.op === 'figure');
}

/**
 * A line that writes the value as found: "HCF = 18", "LCM of 2, 5 and 8 = 40", or a
 * product of primes "2 × 2 × 3 = 12".
 */
function namesValue(value: number): (text: string) => boolean {
  return (text) => {
    const m = /^(.*?)=\s*([\d,]+)$/.exec(text.trim());
    if (!m || Number(m[2].replace(/,/g, '')) !== value) return false;
    const left = m[1].trim();
    if (/^(HCF|LCM|GCD|H\.C\.F\.|L\.C\.M\.)(\s+of\s+[\d,\sand]+)?$/i.test(left)) return true;
    const parts = left.split('×').map((s) => s.trim());
    return parts.length >= 2 && parts.every((p) => /^\d+$/.test(p) && isPrime(Number(p))) && product(parts.map(Number)) === value;
  };
}

/** The last step of the lesson's own multiplication: "24 × 5 = 120", "16 × 9 = 144" (true, whole numbers). */
function multipliesTo(value: number): (text: string) => boolean {
  return (text) => {
    const m = /^(\d+(?:\s*×\s*\d+)+)\s*=\s*([\d,]+)$/.exec(text.trim());
    if (!m || Number(m[2].replace(/,/g, '')) !== value) return false;
    return product(m[1].split('×').map((s) => Number(s.trim()))) === value;
  };
}

export function rowsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<RowsScene> | null {
  const answered = answeredAt(beats);
  const before = (beat: number) => answered < 0 || beat < answered;

  // What the lesson finds, and of which numbers.
  let wants: Want[] = [];
  let numbers: number[] | null = null;
  let goalBeat = -1;
  for (const w of writesOf(beats)) {
    if (!before(w.beat)) break;
    const m = GOAL.exec(w.text);
    if (!m) continue;
    const g = wantOf(m[1]);
    if (!g) continue;
    numbers = (m[2].match(/\d+/g) ?? []).map(Number);
    goalBeat = w.beat;
    const other: Want = g === 'hcf' ? 'lcm' : 'hcf';
    const names = other === 'hcf' ? /\b(HCF|H\.C\.F\.|GCD)\b/ : /\b(LCM|L\.C\.M\.)\b/;
    wants = names.test(w.text) ? ['hcf', 'lcm'] : [g];
    break;
  }
  const lines = primeLines(beats).filter((p) => before(p.beat));
  if (!numbers) {
    // No goal line: a prime line for each of the numbers, and the lesson talks about exactly
    // one of the HCF and the LCM.
    const distinct = Array.from(new Set(lines.map((p) => p.number)));
    if (distinct.length < 2 || distinct.length > 4) return null;
    const said = beats.map((b) => b.say).join(' ');
    const h = /\bH C F\b|\bhighest common factor\b/i.test(said);
    const l = /\bL C M\b|\blowest common multiple\b/i.test(said);
    if (h === l) return null;
    numbers = distinct;
    wants = [h ? 'hcf' : 'lcm'];
  }
  const nums: number[] = numbers;
  if (nums.length < 2 || nums.length > 4 || new Set(nums).size !== nums.length) return null;
  // A prime line for every number, and none for any other (another method, or a helper split).
  if (lines.some((p) => !nums.includes(p.number))) return null;
  if (nums.some((n) => !lines.some((p) => p.number === n))) return null;
  const lessonPrimes: Record<number, number[]> = {};
  for (const p of lines) lessonPrimes[p.number] = p.primes;

  // Where the working starts: the first prime line or tree after the goal line.
  let startBeat = -1;
  for (let b = goalBeat + 1; b < beats.length; b++) {
    if (works(beats[b]) < 0 || !primeWork(beats[b], nums)) continue;
    startBeat = b;
    break;
  }
  if (startBeat < 0) return null;
  if (answered >= 0 && answered <= startBeat) return null;
  const start = { beat: startBeat, op: works(beats[startBeat]) };

  const answers = numbersIn(correctOptionText);
  let best: { lesson: LivingLesson<RowsScene>; reached: number } | null = null;
  for (const want of wants) {
    const scene = buildRowsScene({ id: questionId, want, numbers: nums, lessonPrimes });
    if (!scene) continue;
    const value = scene.expect.value;
    let reached = beatWriting(beats, startBeat, namesValue(value));
    if (reached < 0) reached = beatWriting(beats, startBeat, multipliesTo(value));
    if (reached < 0 || (answered >= 0 && reached > answered)) continue;
    let lesson: LivingLesson<RowsScene>;
    const answersHere = answered < 0 ? reached === beats.length - 1 : answered === reached || answered === reached + 1;
    if (wants.length === 1 && keyedIs(correctOptionText, value) && answersHere) {
      lesson = assembleLesson(beats, scene, start);
      reached = Infinity;
    } else {
      // The lesson takes it from the value to the keyed answer itself.
      const last = answers[answers.length - 1];
      if (reached === beats.length - 1 && !(last !== undefined && close(last, value))) continue;
      lesson = assembleLesson(beats, scene, start, reached);
    }
    if (rowsProblems(lesson.scene).length > 0) continue;
    if (!best || reached < best.reached) best = { lesson, reached };
  }
  return best ? best.lesson : null;
}
