/**
 * The strip and sieve scenes of the factor tree board (divTypes.ts): Living Maths for a
 * divisibility question whose "Explain it to me" lesson (written and checked offline) does
 * one of these:
 *
 *   strip  finds a multiple near a number ("Greatest 3-digit multiple of 57", "555 + ? is
 *          divisible by 12", "1 short of a common multiple"), the one common multiple in a
 *          range ("Groups of 5: none left. Groups of 3: none left." between 40 and 60), or
 *          counts the common multiples in a range ("Below 2009: divisible by both 4 and 6");
 *   sieve  counts the primes in a range or a grid of digits, finds the one number of a list
 *          that is not prime, narrows a range or a list down with clues ("prime, between 40
 *          and 50, ÷ 3 leaves 1 over"), or tests divisors of a number ("2023 diyas: rows of
 *          7, 11 or 17?").
 *
 * It is tried after the trees, the digit tests and the prime rows, so a question any of them
 * teaches never reaches it. The numbers are read from what the lesson writes and says before
 * its working starts (the question as the lesson puts it); the generators (stripBuild.ts,
 * sieveBuild.ts) work everything else out, and the truth rules check it.
 *
 * It is used only when every one of these holds:
 *   - the lesson's opening states one of the shapes above in words this file reads exactly;
 *   - its working starts (the first beat after the opening with a board move) before it
 *     writes its answer;
 *   - the scene's answer is the keyed answer, a single number, so the scene ends the lesson;
 *   - the scene passes every truth rule (stripProblems, sieveProblems).
 * Otherwise the question keeps its ordinary lesson. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, keyedIs, writesOf, type LivingLesson } from '../lessonParts';
import type { SieveRule, SieveScene, SieveShape, SieveSource, StripScene, StripShape } from './divTypes';
import { buildSieveScene, type SieveInput } from './sieveBuild';
import { sieveProblems } from './sieveChecks';
import { buildStripScene, type StripInput } from './stripBuild';
import { stripProblems } from './stripChecks';

/** Where the working starts: the first beat after the opening with a board move. */
function startOf(beats: TeachBeat[]): { beat: number; op: number } | null {
  const answered = answeredAt(beats);
  for (let b = 1; b < beats.length; b++) {
    if ((beats[b].board ?? []).length === 0) continue;
    if (answered >= 0 && answered <= b) return null;
    return { beat: b, op: 0 };
  }
  return null;
}

/** The opening: the lines written and the words said before the working starts. */
function openingOf(beats: TeachBeat[], start: { beat: number }): { lines: string[]; said: string } {
  const lines = writesOf(beats).filter((w) => w.beat < start.beat).map((w) => w.text.trim());
  const said = beats.slice(0, start.beat).map((b) => b.say).join(' ');
  return { lines, said };
}

const ints = (s: string) => (s.match(/\d+/g) ?? []).map(Number);

// ── The multiples strip ─────────────────────────────────────────────────────────

/** What the lesson's opening asks for, as the strip's input (without the id). */
export function stripAsk(lines: string[], said: string): Omit<StripInput, 'id'> | null {
  const text = lines.join('\n');
  const howMany = /\bhow many\b/i.test(text) || /\bhow many\b/i.test(said);

  // One short of a common multiple: "÷ 4 rem 3,  ÷ 5 rem 4,  ÷ 6 rem 5".
  const rems = Array.from(text.matchAll(/÷ (\d+) rem (\d+)/g));
  if (rems.length >= 2) {
    const divisors = rems.map((m) => Number(m[1]));
    const remainders = rems.map((m) => Number(m[2]));
    return { shape: 'short', divisors, remainders, givens: [...divisors, ...remainders] };
  }

  let m = /Greatest (\d)-digit multiple of (\d+)/.exec(text);
  if (m) {
    const bound = 10 ** Number(m[1]) - 1;
    return { shape: 'below', divisors: [Number(m[2])], bound, strict: false, givens: [bound, Number(m[2])] };
  }
  m = /Smallest (\d)-digit multiple of (\d+)/.exec(text);
  if (m) {
    const bound = 10 ** (Number(m[1]) - 1);
    return { shape: 'from', divisors: [Number(m[2])], bound, givens: [bound, Number(m[2])] };
  }
  m = /^(\d+) \+ \? is divisible by (\d+)$/m.exec(text);
  if (m) return { shape: 'add', divisors: [Number(m[2])], bound: Number(m[1]), givens: [Number(m[1]), Number(m[2])] };

  // The numbers that must all go in.
  let divisors: number[] | null = null;
  let but: number | undefined;
  if ((m = /divisible by (\d+) but NOT by (\d+)/.exec(text))) {
    divisors = [Number(m[1])];
    but = Number(m[2]);
  } else if ((m = /divisible by (?:both )?((?:\d+, )*\d+) and (\d+)/.exec(text))) {
    divisors = [...ints(m[1]), Number(m[2])];
  } else if ((m = /Groups of ((?:\d+, )*\d+) or (\d+): none left/.exec(text))) {
    divisors = [...ints(m[1]), Number(m[2])];
  } else if ((m = /Groups of (\d+): none left\. Groups of (\d+): none left\./.exec(text))) {
    divisors = [Number(m[1]), Number(m[2])];
  }
  if (!divisors) return null;
  divisors = [...divisors].sort((a, b) => a - b);

  // The range.
  let range: { lo: number; loIn: boolean; hi: number; hiIn: boolean } | null = null;
  if ((m = /(\d)-digit numbers/.exec(text))) {
    const d = Number(m[1]);
    range = { lo: 10 ** (d - 1), loIn: true, hi: 10 ** d - 1, hiIn: true };
  } else if ((m = /\bBelow (\d+)/i.exec(text))) {
    range = { lo: 1, loIn: true, hi: Number(m[1]), hiIn: false };
  } else if ((m = /\bbetween (\d+) and (\d+)/i.exec(text))) {
    range = { lo: Number(m[1]), loIn: false, hi: Number(m[2]), hiIn: false };
  } else if ((m = /\bMore than (\d+), fewer than (\d+)/i.exec(text))) {
    range = { lo: Number(m[1]), loIn: false, hi: Number(m[2]), hiIn: false };
  } else if ((m = /^(\d+) to (\d+):/m.exec(text))) {
    range = { lo: Number(m[1]), loIn: true, hi: Number(m[2]), hiIn: true };
  }
  if (!range) return null;
  const givens = [...divisors, ...(but ? [but] : []), range.lo, range.hi];

  if (/as large as possible/i.test(text)) {
    if (range.loIn || range.hiIn || but) return null;
    return { shape: 'below', divisors, bound: range.hi, strict: true, above: range.lo, digitSum: /Sum of digits/i.test(text), givens };
  }
  const shape: StripShape = howMany ? 'count' : 'between';
  if (shape === 'between' && but) return null;
  return { shape, divisors, range, but, givens };
}

export function stripFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<StripScene> | null {
  const start = startOf(beats);
  if (!start) return null;
  const { lines, said } = openingOf(beats, start);
  const ask = stripAsk(lines, said);
  if (!ask) return null;
  const scene = buildStripScene({ id: questionId, ...ask });
  if (!scene || !keyedIs(correctOptionText, scene.answer)) return null;
  const lesson = assembleLesson(beats, scene, start);
  return stripProblems(lesson.scene).length === 0 ? lesson : null;
}

// ── The sieve ───────────────────────────────────────────────────────────────────

/** A range "between a and b" or "from a to b", without ends that cannot be prime anyway (a prime count is the same). */
function primeRange(a: number, b: number, inclusive: boolean): SieveSource {
  let lo = inclusive ? a : a + 1;
  let hi = inclusive ? b : b - 1;
  const notPrime = (n: number) => n < 2 || (n > 2 && n % 2 === 0) || (n > 5 && n % 5 === 0);
  if (lo % 10 === 0 && notPrime(lo)) lo++;
  if (hi > 99 && hi % 10 === 0 && notPrime(hi)) hi--;
  return { kind: 'range', lo, hi };
}

/** What the lesson's opening asks for, as the sieve's input (without the id and the result words). */
export function sieveAsk(lines: string[], said: string): Omit<SieveInput, 'id' | 'words'> | null {
  const text = lines.join('\n');
  const howMany = /\bhow many\b/i.test(text) || /\bhow many\b/i.test(said);
  let m: RegExpExecArray | null;

  // Primes in a range: "How many odd primes between 1 and 100?", "Primes between 90 and 100?".
  if ((m = /\b(?:How many )?(odd |even )?primes between (\d+) and (\d+)\?/i.exec(text))) {
    const kind = (m[1] ?? '').trim().toLowerCase();
    const shape: SieveShape = kind === 'odd' ? 'odd' : kind === 'even' ? 'even' : 'count';
    return { shape, source: primeRange(Number(m[2]), Number(m[3]), false), primes: true, clues: [], givens: [Number(m[2]), Number(m[3])] };
  }
  // Primes reversed: "Primes from 50 to 100: still prime reversed?".
  if ((m = /^Primes from (\d+) to (\d+): still prime reversed\?$/m.exec(text))) {
    return { shape: 'reverse', source: primeRange(Number(m[1]), Number(m[2]), true), primes: true, clues: [], givens: [Number(m[1]), Number(m[2])] };
  }
  // Prime digits: "2-digit primes whose digits are both prime: how many?".
  if (/^2-digit primes whose digits are both prime/m.test(text)) {
    return { shape: 'digits', source: { kind: 'digits', digits: [2, 3, 5, 7] }, primes: true, clues: [], givens: [] };
  }
  // The odd one out: a list of numbers, one of which "does not belong".
  if (/\bdoes not belong\b/i.test(said) && lines.length >= 1 && (m = /^(\d+(?:, \d+)+)$/.exec(lines[0]))) {
    const values = ints(m[1]);
    return { shape: 'outlier', source: { kind: 'list', values }, primes: true, clues: [], givens: values };
  }
  // A prime in a range, with a remainder: "prime, between 40 and 50, ÷ 3 leaves 1 over".
  if ((m = /^prime, between (\d+) and (\d+), ÷ (\d+) leaves (\d+) over$/m.exec(text))) {
    const [a, b, d, r] = [m[1], m[2], m[3], m[4]].map(Number);
    return { shape: 'clue', source: primeRange(a, b, false), primes: true, clues: [{ kind: 'remainder', d, r }], givens: [a, b, d, r] };
  }
  // Remainder clues: "2s: 1 left. 3s: 1 left. 5s: none left." with "Fewer than 50 coins".
  const clueLine = lines.find((l) => /^(\d+s: (?:none|\d+) left\.\s*)+$/.test(l));
  const below = /^Fewer than (\d+)\b/m.exec(text);
  if (clueLine && below) {
    const all = Array.from(clueLine.matchAll(/(\d+)s: (none|\d+) left\./g)).map((x) => ({ d: Number(x[1]), r: x[2] === 'none' ? 0 : Number(x[2]) }));
    const zero = all.filter((c) => c.r === 0);
    if (zero.length !== 1) return null;
    const step = zero[0].d;
    const clues: SieveRule[] = all.filter((c) => c.r !== 0).map((c) => ({ kind: 'remainder', d: c.d, r: c.r }));
    return { shape: 'clue', source: { kind: 'multiples', step, below: Number(below[1]) }, primes: false, clues, givens: [...all.flatMap((c) => [c.d, c.r]), Number(below[1])] };
  }
  // A divisor test: "2023 diyas: rows of 7, 11 or 17?" (how many work).
  if (howMany && (m = /^(\d+) [a-z]+: rows of ((?:\d+, )*\d+) or (\d+)\?$/m.exec(text))) {
    const n = Number(m[1]);
    const values = [...ints(m[2]), Number(m[3])];
    return { shape: 'divides', source: { kind: 'list', values }, primes: false, clues: [{ kind: 'divides', n }], givens: [n, ...values] };
  }
  // The one that cannot be: "84 chocolates shared equally, none left over" and "Friends: 6, 12, 14 or 16?".
  const shared = /^(\d+) [a-z]+ shared equally/m.exec(text);
  const choices = /^[A-Z][a-z]+: ((?:\d+, )*\d+) or (\d+)\?$/m.exec(text);
  if (shared && choices && /\b(impossible|cannot)\b/i.test(said)) {
    const n = Number(shared[1]);
    const values = [...ints(choices[1]), Number(choices[2])];
    return { shape: 'cannot', source: { kind: 'list', values }, primes: false, clues: [{ kind: 'divides', n }], givens: [n, ...values] };
  }
  return null;
}

/** The widest a result row's words may be on a phone (board units, at the row font). */
const WORDS_MAX = 312;

/** The words of the lesson's answer line around its number, when they fit: "Coins = 25", "43 coins", "Cannot be: 16". */
export function resultWords(beats: TeachBeat[], value: number): SieveInput['words'] {
  const line = beats.flatMap((b) => b.board ?? []).find((op) => op.op === 'write' && op.tone === 'answer');
  if (!line || line.op !== 'write') return undefined;
  const t = line.text.trim();
  let w: SieveInput['words'];
  let m: RegExpExecArray | null;
  if ((m = /^([A-Z][A-Za-z ]*[a-z]) = (\d+)$/.exec(t)) && Number(m[2]) === value) w = { text: m[1], at: 'before', eq: true };
  else if ((m = /^([A-Z][A-Za-z ]*[a-z]:) (\d+)$/.exec(t)) && Number(m[2]) === value) w = { text: m[1], at: 'before', eq: false };
  else if ((m = /^(\d+) ([a-z][a-z ]*[a-z])$/.exec(t)) && Number(m[1]) === value) w = { text: m[2], at: 'after', eq: false };
  if (!w) return undefined;
  const chars = w.text.length + String(value).length + (w.eq ? 3 : 1);
  return chars * 13.2 + 36 <= WORDS_MAX ? w : undefined;
}

export function sieveFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SieveScene> | null {
  const start = startOf(beats);
  if (!start) return null;
  const { lines, said } = openingOf(beats, start);
  const ask = sieveAsk(lines, said);
  if (!ask) return null;
  const first = buildSieveScene({ id: questionId, ...ask });
  if (!first || !keyedIs(correctOptionText, first.answer)) return null;
  const words = resultWords(beats, first.answer);
  const scene = words ? buildSieveScene({ id: questionId, ...ask, words }) : first;
  if (!scene || scene.answer !== first.answer) return null;
  const lesson = assembleLesson(beats, scene, start);
  return sieveProblems(lesson.scene).length === 0 ? lesson : null;
}
