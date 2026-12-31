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
 *     the H C F or the L C M ("39 − 3 = 36 ... their H C F"; both, when it works out both),
 *     or (Grade 4 stories, storyGoal) the right choice of its turn names it ("The HCF of 48
 *     and 60"), or it talks about exactly one of them and exactly one pair of the question's
 *     numbers is backed by its own lists and lines, with no third number worked with;
 *   - the lesson already teaches with prime factors (a factor tree or a prime line), or,
 *     for a small LCM, lists multiples, or, for a small HCF, lists every factor of a number
 *     (owner's choice: trees for small LCMs too; Grade 4 lessons list factors). When the
 *     trees replace factor lists, the lesson's plan to list them is not played first;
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

/** "Factors of 35: 1, 5, 7, 35", "Multiples of 15: 15, 30, 45". */
const FACTOR_LIST = /^Factors of (\d+):\s*(\d+(?:,\s*\d+)*)$/i;
const MULTIPLE_LIST = /^Multiples of (\d+):\s*(\d+(?:,\s*\d+)*)$/i;

function listNumbers(text: string): number[] {
  return text.split(',').map((s) => Number(s.trim()));
}

/** The list is every factor of n, smallest first. */
function listIsFactors(n: number, text: string): boolean {
  const want: number[] = [];
  for (let d = 1; d <= n; d++) if (n % d === 0) want.push(d);
  const got = listNumbers(text);
  return got.length === want.length && got.every((v, i) => v === want[i]);
}

/** The list is the first few multiples of n, in order from n. */
function listIsMultiples(n: number, text: string): boolean {
  const got = listNumbers(text);
  return got.length >= 2 && got.every((v, i) => v === n * (i + 1));
}

function gcdOf(a: number, b: number): number {
  return b === 0 ? a : gcdOf(b, a % b);
}

/** A true line "a × b = c" or "c = a × b" (two whole factors), as [a, b, c]; or null. */
function timesLine(text: string): [number, number, number] | null {
  const t = text.trim();
  const m = /^(\d+) × (\d+) = (\d+)$/.exec(t) ?? null;
  if (m) return Number(m[1]) * Number(m[2]) === Number(m[3]) ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  const r = /^(\d+) = (\d+) × (\d+)$/.exec(t);
  if (r) return Number(r[2]) * Number(r[3]) === Number(r[1]) ? [Number(r[2]), Number(r[3]), Number(r[1])] : null;
  return null;
}

/** A true line "a ÷ b = c" (exact), as [a, b, c]; or null. */
function divideLine(text: string): [number, number, number] | null {
  const m = /^(\d+) ÷ (\d+) = (\d+)$/.exec(text.trim());
  if (!m) return null;
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return b > 0 && b * c === a ? [a, b, c] : null;
}

/**
 * A Grade 4 story's goal when the board names none: the child's turn whose right choice is
 * "The HCF of 48 and 60"; or the lesson says it finds the L C M (or the H C F), and exactly
 * one pair of numbers from its question lines is backed by its own working: each number has
 * its list ("Multiples of 15: 15, 30, 45" reaching the value), or a true line joins it to the
 * value ("10 × 3 = 30", "48 ÷ 12 = 4").
 */
function storyGoal(beats: TeachBeat[], answered: number): { goal: FactorGoal; numbers: [number, number]; beat: number } | null {
  const upTo = answered < 0 ? beats.length : answered;
  for (let k = 0; k < upTo; k++) {
    const ask = beats[k].ask;
    if (!ask || ask.kind !== 'choose') continue;
    const m = GOAL.exec(ask.choices[ask.answer] ?? '');
    const g = m ? goalWord(m[1]) : null;
    if (m && g) return { goal: g, numbers: [Number(m[2]), Number(m[3])], beat: k };
  }
  const saysH = (s: string) => /\bH C F\b|\bhighest common factor\b/i.test(s);
  const saysL = (s: string) => /\bL C M\b|\bcommon multiples?\b/i.test(s);
  const said = beats.slice(0, upTo).map((b) => b.say).join(' ');
  const h = saysH(said);
  const l = saysL(said);
  if (h === l) return null;
  const goal: FactorGoal = h ? 'hcf' : 'lcm';
  const beat = beats.findIndex((b) => (goal === 'hcf' ? saysH(b.say) : saysL(b.say)));
  // Its working, up to and including the beat where it answers.
  const work = writesOf(beats).filter((w) => w.beat <= upTo).map((w) => w.text.trim());
  // The question's numbers: the lines the lesson writes in its first beat.
  const first = writesOf(beats).filter((w) => w.beat === 0).map((w) => w.text).join(' ');
  const cands = Array.from(new Set(numbersIn(first.replace(/\d+-digit/g, ' ').replace(/[−-]/g, ' ')).filter((n) => Number.isInteger(n) && n >= 2)));
  const backed = (n: number, value: number): boolean => work.some((t) => {
    const list = (goal === 'lcm' ? MULTIPLE_LIST : FACTOR_LIST).exec(t);
    if (list && Number(list[1]) === n) {
      const ok = goal === 'lcm' ? listIsMultiples(n, list[2]) : listIsFactors(n, list[2]);
      return ok && listNumbers(list[2]).includes(value);
    }
    const times = timesLine(t);
    if (times) {
      const [x, y, z] = times;
      return goal === 'lcm' ? z === value && (x === n || y === n) : z === n && (x === value || y === value);
    }
    const div = divideLine(t);
    if (div) {
      const [x, y] = div;
      return goal === 'lcm' ? x === value && y === n : x === n && y === value;
    }
    return false;
  });
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < cands.length; i++) {
    for (let j = i + 1; j < cands.length; j++) {
      const [a, b] = [cands[i], cands[j]];
      const g = gcdOf(a, b);
      const value = goal === 'hcf' ? g : (a / g) * b;
      if (backed(a, value) && backed(b, value)) pairs.push([a, b]);
    }
  }
  if (pairs.length !== 1 || beat < 0) return null;
  // A story about three numbers is not a story about two: no other number of the question
  // may be worked with (listed, or in a multiplication or division).
  const involved = (n: number): boolean => work.some((t) => {
    const list = MULTIPLE_LIST.exec(t) ?? FACTOR_LIST.exec(t);
    if (list && Number(list[1]) === n) return true;
    const line = timesLine(t) ?? divideLine(t);
    return !!line && (line[0] === n || line[1] === n);
  });
  if (cands.some((c) => !pairs[0].includes(c) && involved(c))) return null;
  return { goal, numbers: pairs[0], beat };
}

export function factorsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<FactorScene> | null {
  const answered = answeredAt(beats);
  const before = (beat: number) => answered < 0 || beat < answered;

  // What the lesson finds, and of which two numbers.
  let goals: FactorGoal[] = [];
  let numbers: [number, number] | null = null;
  let goalBeat = -1;
  // A story's working may start in the beat that names its goal (storyGoal).
  let storyFrom = -1;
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
  if (!numbers && lines.length === 0) {
    // A story (Grade 4) that names no goal on the board and writes no prime line: the
    // child's own turn names it ("The HCF of 48 and 60"), or the lesson says which it
    // finds and lists factors or multiples (storyGoal).
    const story = storyGoal(beats, answered);
    if (story) {
      numbers = story.numbers;
      goals = [story.goal];
      goalBeat = story.beat;
      storyFrom = story.beat;
    }
  }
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
  for (let b = storyFrom >= 0 ? storyFrom : goalBeat + 1; b < beats.length; b++) {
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
  // Grade 4 lessons find a small HCF by listing the factors of a number ("Factors of 35: 1, 5, 7, 35").
  const listsFactors = lessonWork.some((b) => (b.board ?? []).some((op) => {
    if (op.op !== 'write') return false;
    const m = FACTOR_LIST.exec(op.text.trim());
    return !!m && nums.includes(Number(m[1])) && listIsFactors(Number(m[1]), m[2]);
  }));
  const single = goals.length === 1 ? goals[0] : null;
  if (!usesPrimes && !(listsMultiples && single === 'lcm') && !(listsFactors && single === 'hcf')) return null;
  let start = { beat: startBeat, op: works(beats[startBeat]) };
  if (!usesPrimes && listsFactors) {
    // The trees replace the lesson's lists, so its plan to list them ("so let's list them
    // all") is not played before them: the scene starts at that beat.
    const plan = beats.findIndex((b, k) => k > goalBeat && k < startBeat && !b.ask && /\blist|\ball the factors\b|\bevery factor\b/i.test(b.say));
    if (plan >= 0) start = { beat: plan, op: 0 };
  }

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
