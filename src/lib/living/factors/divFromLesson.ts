/**
 * The strip and sieve scenes of the factor tree board (divTypes.ts): Living Maths for a
 * divisibility question whose "Explain it to me" lesson (written and checked offline) does
 * one of these:
 *
 *   strip  finds a multiple near a number ("Greatest 3-digit multiple of 57", "555 + ? is
 *          divisible by 12", "1 short of a common multiple"), the one common multiple in a
 *          range ("Groups of 5: none left. Groups of 3: none left." between 40 and 60), or
 *          counts the common multiples in a range ("Below 2009: divisible by both 4 and 6"),
 *          or (Grade 4) the multiples of one number or two in a range ("From 100 to 300: how
 *          many are divisible by 9?", "Multiples of 4 and of 5, up to 100. In both = ?");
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

  // Grade 4 counts in a range, both ends counted: "From 100 to 300: how many are divisible by 9?",
  // "From 1 to 100: multiples of 4, but not of 6 = ?", "Multiples of 4 and of 5, up to 100. In both = ?".
  if ((m = /^From (\d+) to (\d+): how many are divisible by (\d+)\?$/m.exec(text))) {
    const [lo, hi, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return { shape: 'count', divisors: [d], range: { lo, loIn: true, hi, hiIn: true }, givens: [d, lo, hi] };
  }
  if ((m = /^From (\d+) to (\d+): multiples of (\d+), but not of (\d+) = \?$/m.exec(text))) {
    const [lo, hi, d, not] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    return { shape: 'count', divisors: [d], range: { lo, loIn: true, hi, hiIn: true }, but: not, givens: [d, not, lo, hi] };
  }
  if ((m = /^Multiples of (\d+) and of (\d+), up to (\d+)\. In both = \?$/m.exec(text))) {
    const [a, b, hi] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return { shape: 'count', divisors: [a, b].sort((x, y) => x - y), range: { lo: 1, loIn: true, hi, hiIn: true }, givens: [a, b, hi] };
  }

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
  if (!ask) return remainderFromLesson(questionId, beats, correctOptionText, lines);
  const scene = buildStripScene({ id: questionId, ...ask });
  if (!scene || !keyedIs(correctOptionText, scene.answer)) return null;
  const lesson = assembleLesson(beats, scene, start);
  return stripProblems(lesson.scene).length === 0 ? lesson : null;
}

/** "÷ 9: remainders 4 and 7. Sum ÷ 9: remainder?" */
const REMAINDER_SUM = /^÷ (\d+): remainders (\d+) and (\d+)\. Sum ÷ (\d+): remainder\?$/;

/**
 * The remainder of a sum (design/living-maths/boards/mixed-round3.md): the lesson picks a number
 * for each remainder ("9 + 4 = 13", "9 + 7 = 16"), adds them ("13 + 16 = 29"), divides
 * ("9 × 3 = 27", "29 = 9 × 3 + 2"), then shows why it works for any numbers ("4 + 7 = 11",
 * "11 − 9 = 2", its answer). The scene takes over at its "9 × 3 = 27" and ends on that answer,
 * so the lesson's own reason is part of the scene. Used only when the lesson writes every one of
 * those lines, true, in that order, answers on the last, and the remainder is the keyed answer.
 */
function remainderFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, opening: string[]): LivingLesson<StripScene> | null {
  const m = opening.map((l) => REMAINDER_SUM.exec(l)).find((x) => x);
  if (!m) return null;
  const [d, r1, r2, d2] = [m[1], m[2], m[3], m[4]].map(Number);
  if (d !== d2) return null;
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const sumAt = writes.findIndex((w) => {
    const s = /^(\d+) \+ (\d+) = (\d+)$/.exec(w.text.trim());
    return !!s && Number(s[1]) % d === r1 && Number(s[2]) % d === r2 && Number(s[1]) + Number(s[2]) === Number(s[3]);
  });
  if (sumAt < 0) return null;
  const [a, b, S] = (/^(\d+) \+ (\d+) = (\d+)$/.exec(writes[sumAt].text.trim()) ?? []).slice(1).map(Number);
  // The lesson made each picked number itself: "9 + 4 = 13".
  for (const [x, r] of [[a, r1], [b, r2]]) {
    if (!writes.slice(0, sumAt).some((w) => w.text.trim() === `${x - r} + ${r} = ${x}`)) return null;
  }
  const q = Math.floor(S / d);
  const rem = S % d;
  const R = r1 + r2;
  // Each next line of the lesson's route, in order after the one before.
  const after = (from: number, text: string) => writes.findIndex((w, i) => i > from && w.text.trim() === text);
  const workAt = after(sumAt, `${d} × ${q} = ${d * q}`);
  const backAt = workAt < 0 ? -1 : after(workAt, `${S} = ${d} × ${q} + ${rem}`);
  const addAt = backAt < 0 ? -1 : after(backAt, `${r1} + ${r2} = ${R}`);
  const outAt = addAt < 0 ? -1 : after(addAt, `${R} − ${d} = ${R - d}`);
  if (outAt < 0 || writes[outAt].beat !== answered) return null;
  const start = { beat: writes[workAt].beat, op: writes[workAt].op };
  if (start.beat <= writes[sumAt].beat) return null;
  const scene = buildStripScene({ id: questionId, shape: 'remainder', divisors: [d], bound: S, remainders: [r1, r2], sumOf: [a, b], givens: [d, r1, r2] });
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

/** "1 to 50: exactly three factors?" */
const THREE_FACTORS = /^1 to (\d+): exactly three factors\?$/;

/**
 * How many numbers up to a bound have exactly three factors (mixed-round3.md): the lesson
 * argues first that only a square number has an odd number of factors (its own beats, kept as
 * the intro), then writes the squares ("1, 4, 9, 16, 25, 36, 49") and counts each one's
 * factors. The scene takes over at that list. Used only when the lesson writes exactly the
 * squares up to the bound, says "square", and answers after the list.
 */
function threeFactorsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SieveScene> | null {
  const opening = writesOf(beats).filter((w) => w.beat === 0).map((w) => THREE_FACTORS.exec(w.text.trim())).find((m) => m);
  if (!opening) return null;
  const top = Number(opening[1]);
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const squares: number[] = [];
  for (let k = 1; k * k <= top; k++) squares.push(k * k);
  const list = writesOf(beats).find((w) => w.beat > 0 && w.beat < answered && w.text.trim() === squares.join(', '));
  if (!list) return null;
  if (!/\bsquare\b/i.test(beats.slice(0, list.beat + 1).map((b) => b.say).join(' '))) return null;
  const input: SieveInput = { id: questionId, shape: 'three', source: { kind: 'list', values: squares }, primes: false, clues: [{ kind: 'three' }], givens: [1, top] };
  const scene = buildSieveScene(input);
  if (!scene || !keyedIs(correctOptionText, scene.answer)) return null;
  const lesson = assembleLesson(beats, scene, { beat: list.beat, op: list.op });
  return sieveProblems(lesson.scene).length === 0 ? lesson : null;
}

export function sieveFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<SieveScene> | null {
  const start = startOf(beats);
  if (!start) return null;
  const { lines, said } = openingOf(beats, start);
  const ask = sieveAsk(lines, said);
  if (!ask) return threeFactorsFromLesson(questionId, beats, correctOptionText);
  const first = buildSieveScene({ id: questionId, ...ask });
  if (!first || !keyedIs(correctOptionText, first.answer)) return null;
  const words = resultWords(beats, first.answer);
  const scene = words ? buildSieveScene({ id: questionId, ...ask, words }) : first;
  if (!scene || scene.answer !== first.answer) return null;
  const lesson = assembleLesson(beats, scene, start);
  return sieveProblems(lesson.scene).length === 0 ? lesson : null;
}
