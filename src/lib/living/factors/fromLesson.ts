/**
 * The factor tree board ('factors'): Living Maths for a question whose "Explain it to
 * me" lesson finds the HCF or LCM of two numbers.
 *
 * The lesson (written and checked offline) supplies the two numbers and what is asked;
 * the generator (build.ts) works out the trees, the Venn and the check. A Living lesson
 * has three parts (src/lib/living/lessonParts.ts):
 *   - intro: the lesson's own beats before its working (the question, a story, a first
 *     "could the HCF be bigger than 48?" turn, "39 − 3 = 36"), played as written;
 *   - the Living scene;
 *   - after: when the question asks for more than the HCF or LCM ("18 bags, 4 chocolates
 *     in each", "LCM + HCF"), the lesson's own beats from where it writes that value.
 *
 * It is used only when every one of these holds:
 *   - the lesson names what it finds and the two numbers ("HCF of 56 and 48 = ?",
 *     "Find the LCM of 18 and 8"), or it writes exactly two prime lines and talks about
 *     the H C F or the L C M ("39 − 3 = 36 ... their H C F"; both, when it works out both);
 *   - the lesson already teaches with prime factors (a factor tree or a prime line), or,
 *     for a small LCM, lists multiples (owner's choice: trees for small LCMs too);
 *   - its own prime lines agree with the trees; its working starts before its answer
 *     (a lesson that answers first gets no scene);
 *   - the scene's value is the keyed answer, or the lesson itself writes that value
 *     ("2 × 3 × 3 = 18", else the last step of its own multiplication, "16 × 9 = 144")
 *     before its own checked ending takes over;
 *   - the scene passes every truth rule (factorProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, beatWriting, close, keyedIs, numbersIn, writesOf, type LivingLesson } from '../lessonParts';
import { buildFactorScene } from './build';
import { factorProblems } from './checks';
import { isPrime, product } from './primes';
import type { FactorGoal, FactorScene } from './types';

/**
 * Chapters (topic-tree nodes) whose questions get the factor tree board. Grade 5 first.
 * gr5_squares is left out for now: its prime-factor questions pair primes for squares,
 * which comes later (design/living-maths/boards/DECISIONS.md).
 */
export const FACTOR_NODES: ReadonlySet<string> = new Set(['gr5_hcflcm', 'gr5_divisibility']);

/** "HCF of 56 and 48", "Find the LCM of 18 and 8", "The H.C.F. of 513 and 456". Two numbers only. */
const GOAL = /\b(HCF|LCM|GCD|H\.C\.F\.|L\.C\.M\.)\s+of\s+(\d+)\s+and\s+(\d+)(?=\s*(?:=|\?|$|\.|,|\s))/;

/** A prime line the lesson writes: "56 = 2 × 2 × 2 × 7", "7 = 7 (prime)". */
const PRIME_LINE = /^(\d+)\s*=\s*(\d+(?:\s*×\s*\d+)*)\s*(\(prime\))?$/;

interface PrimeLine {
  beat: number;
  number: number;
  primes: number[];
}

/** The lesson's lines that write a number as a product of primes, in order. */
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

function goalWord(w: string): FactorGoal | null {
  const c = w.replace(/\./g, '').toUpperCase();
  return c === 'HCF' || c === 'GCD' ? 'hcf' : c === 'LCM' ? 'lcm' : null;
}

/** A beat with something on the board that is working: a line or a figure (not just marks). */
function works(beat: TeachBeat): number {
  return (beat.board ?? []).findIndex((op) => op.op === 'write' || op.op === 'figure');
}

/** Does this beat draw a factor tree, or write a prime line, for one of the numbers? */
function primeWork(beat: TeachBeat, numbers: number[]): boolean {
  return (beat.board ?? []).some((op) => {
    if (op.op === 'figure') return op.spec.kind === 'factorTree' && numbers.includes(Number((op.spec as { number?: unknown }).number));
    if (op.op !== 'write') return false;
    const m = PRIME_LINE.exec(op.text.trim());
    return !!m && numbers.includes(Number(m[1]));
  });
}

/** A line that writes the value as an HCF or LCM, or as a product of primes: "HCF = 18", "2 × 3 × 3 = 18". */
function writesValue(value: number): (text: string) => boolean {
  return (text) => {
    const m = /^(.*?)=\s*([\d,]+)$/.exec(text.trim());
    if (!m || Number(m[2].replace(/,/g, '')) !== value) return false;
    const left = m[1].trim();
    if (/^(HCF|LCM|GCD|H\.C\.F\.|L\.C\.M\.)$/i.test(left)) return true;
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

export function factorsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<FactorScene> | null {
  const answered = answeredAt(beats);
  const before = (beat: number) => answered < 0 || beat < answered;

  // What the lesson finds, and of which two numbers.
  let goals: FactorGoal[] = [];
  let numbers: [number, number] | null = null;
  let goalBeat = -1;
  for (const w of writesOf(beats)) {
    if (!before(w.beat)) break;
    const m = GOAL.exec(w.text);
    if (!m) continue;
    const g = goalWord(m[1]);
    if (!g) continue;
    numbers = [Number(m[2]), Number(m[3])];
    goalBeat = w.beat;
    // "LCM + HCF of 12 and 90": both are found; the lesson finishes the sum itself.
    const other: FactorGoal = g === 'hcf' ? 'lcm' : 'hcf';
    const names = other === 'hcf' ? /\b(HCF|H\.C\.F\.|GCD)\b/ : /\b(LCM|L\.C\.M\.)\b/;
    goals = names.test(w.text) ? ['hcf', 'lcm'] : [g];
    break;
  }
  const lines = primeLines(beats).filter((p) => before(p.beat));
  if (!numbers) {
    // No goal line ("39 ÷ ? and 51 ÷ ? both leave remainder 3"): exactly two numbers split into
    // primes, and the lesson talks about exactly one of the HCF and the LCM.
    const distinct = Array.from(new Set(lines.map((p) => p.number)));
    if (distinct.length !== 2) return null;
    const said = beats.map((b) => b.say).join(' ');
    const h = /\bH C F\b|\bhighest common factor\b/i.test(said);
    const l = /\bL C M\b|\blowest common multiple\b/i.test(said);
    if (!h && !l) return null;
    numbers = [distinct[0], distinct[1]];
    // Both talked about ("LCM − 13 × HCF, for 45 and 54"): both are found, and the lesson
    // takes over from whichever it writes first.
    goals = h && l ? ['hcf', 'lcm'] : [h ? 'hcf' : 'lcm'];
  }
  const nums: number[] = numbers;
  // Prime lines for any other number (a third number, a helper split) mean another method.
  if (lines.some((p) => !nums.includes(p.number))) return null;
  const lessonPrimes: Record<number, number[]> = {};
  for (const p of lines) lessonPrimes[p.number] = p.primes;

  // Where the working starts: the first line or figure after the goal line (or, with no
  // goal line, the first tree or prime line).
  let startBeat = -1;
  for (let b = goalBeat + 1; b < beats.length; b++) {
    if (works(beats[b]) < 0) continue;
    if (goalBeat < 0 && !primeWork(beats[b], nums)) continue;
    startBeat = b;
    break;
  }
  if (startBeat < 0) return null;
  // A lesson that answers before it works gets no scene.
  if (answered >= 0 && answered <= startBeat) return null;
  // The lesson already teaches with primes, or lists multiples for a small LCM.
  const lessonWork = beats.slice(startBeat, answered < 0 ? beats.length : answered + 1);
  const usesPrimes = lessonWork.some((b) => primeWork(b, nums));
  const listsMultiples = lessonWork.some((b) => (b.board ?? []).some((op) => op.op === 'write' && /^Multiples of \d+/i.test(op.text)));
  if (!usesPrimes && !(listsMultiples && goals.length === 1 && goals[0] === 'lcm')) return null;
  const start = { beat: startBeat, op: works(beats[startBeat]) };

  const answers = numbersIn(correctOptionText);
  let best: { lesson: LivingLesson<FactorScene>; reached: number } | null = null;
  for (const goal of goals) {
    const scene = buildFactorScene({ id: questionId, goal, numbers, lessonPrimes });
    if (!scene) continue;
    const value = scene.expect.value;
    let lesson: LivingLesson<FactorScene>;
    let reached = Infinity;
    if (goals.length === 1 && keyedIs(correctOptionText, value)) {
      lesson = assembleLesson(beats, scene, start);
    } else {
      // The lesson takes it from the value to the keyed answer itself.
      reached = beatWriting(beats, startBeat, writesValue(value));
      // Else the last step of the lesson's own multiplication: "16 × 9 = 144".
      if (reached < 0) reached = beatWriting(beats, startBeat, multipliesTo(value));
      if (reached < 0 || (answered >= 0 && reached > answered)) continue;
      const last = answers[answers.length - 1];
      if (reached === beats.length - 1 && !(last !== undefined && close(last, value))) continue;
      lesson = assembleLesson(beats, scene, start, reached);
    }
    if (factorProblems(lesson.scene).length > 0) continue;
    // With both HCF and LCM asked, hand back at whichever the lesson reaches first.
    if (!best || reached < best.reached) best = { lesson, reached };
  }
  return best ? best.lesson : null;
}
