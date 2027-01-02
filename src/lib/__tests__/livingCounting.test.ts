import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { keyedIs } from '@/lib/living/lessonParts';
import { cursorsOf } from '@/lib/living/scene';
import { BOARDS, livingLessonFor } from '@/lib/living/registry';
import { buildCountScene, whyNotCount, type CountInput } from '@/lib/living/counting/build';
import { countProblems } from '@/lib/living/counting/checks';
import { countingFromLesson } from '@/lib/living/counting/fromLesson';
import { countingLogic } from '@/lib/living/counting/logic';
import { countBoardAt } from '@/lib/living/counting/state';
import { tokenKey, type CountFrame, type CountRow, type CountScene } from '@/lib/living/counting/types';

/**
 * The counting boxes board (design/living-maths/boards/counting-boxes.md).
 *
 * The brute-force counts in this file are worked out from the question's own words, by
 * walking every whole number the question could mean, with nothing borrowed from the board's
 * reader or generator (src/lib/living/counting/). A served scene must agree with that count
 * and with the keyed answer.
 */

interface BankQuestion {
  id: string;
  node: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
  source: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const BANK = JSON.parse(readFileSync(path.join(process.cwd(), 'data/bank/grade5/gr5_counting.json'), 'utf8')) as BankQuestion[];
const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt?.text ?? '';
}

const clone = (s: CountScene): CountScene => JSON.parse(JSON.stringify(s)) as CountScene;

function must(input: CountInput): CountScene {
  const scene = buildCountScene(input);
  if (!scene) throw new Error(whyNotCount(input) ?? 'no scene');
  return scene;
}

function served(id: string): CountScene {
  const q = BANK.find((x) => x.id === id);
  if (!q) throw new Error(`no question ${id}`);
  const lesson = countingFromLesson(q.id, LESSONS[q.id].beats, correctText(q), q.node);
  if (!lesson) throw new Error(`${id} is not served`);
  return lesson.scene;
}

// ---------------------------------------------------------------------------------------
// The independent count: from the question's words, by walking every number.
// ---------------------------------------------------------------------------------------

const WORD_LENGTH: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };

function isPrimeSlow(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d < n; d++) if (n % d === 0) return false;
  return true;
}

function count(lo: number, hi: number, keep: (n: number) => boolean): number {
  let c = 0;
  for (let n = lo; n <= hi; n++) if (keep(n)) c++;
  return c;
}

/** Every n-digit number using each digit of `pool` at most once (each exactly once when it has n digits). */
function usesOnce(n: number, pool: number[]): boolean {
  const left = [...pool];
  for (const ch of String(n)) {
    const i = left.indexOf(Number(ch));
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

function lengthWord(s: string): number {
  return /^\d$/.test(s) ? Number(s) : WORD_LENGTH[s.toLowerCase()];
}

/** The brute-force answer to a counting question, from its text alone; null when the text is not one of ours. */
function bruteForce(text: string): number | null {
  const t = text.replace(/\s+/g, ' ');
  let m: RegExpMatchArray | null;
  if ((m = t.match(/from (\d+) to (\d+) are divisible by (\d+)/))) {
    const [a, b, k] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return count(a, b, (n) => n % k === 0);
  }
  if ((m = t.match(/(odd|even) numbers are there from (\d+) to (\d+)/))) {
    const r = m[1] === 'odd' ? 1 : 0;
    return count(Number(m[2]), Number(m[3]), (n) => n % 2 === r);
  }
  if ((m = t.match(/between (\d+) and (\d+) are exactly divisible by (\d+)/))) {
    const [a, b, k] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return count(a + 1, b - 1, (n) => n % k === 0);
  }
  if ((m = t.match(/(\w+)-digit multiples of (\d+)/))) {
    const L = lengthWord(m[1]);
    return count(10 ** (L - 1), 10 ** L - 1, (n) => n % Number(m![2]) === 0);
  }
  if ((m = t.match(/A book has (\d+) pages/))) {
    let digits = 0;
    for (let p = 1; p <= Number(m[1]); p++) digits += String(p).length;
    return digits;
  }
  if ((m = t.match(/prime numbers from 1 to (\d+), how many times is the digit (\d)/))) {
    const [hi, d] = [Number(m[1]), m[2]];
    let c = 0;
    for (let n = 1; n <= hi; n++) if (isPrimeSlow(n)) c += String(n).split('').filter((x) => x === d).length;
    return c;
  }
  if ((m = t.match(/digit (\d) used in writing all the (\w+)-digit prime numbers/))) {
    const [d, L] = [m[1], lengthWord(m[2])];
    let c = 0;
    for (let n = 10 ** (L - 1); n < 10 ** L; n++) if (isPrimeSlow(n)) c += String(n).split('').filter((x) => x === d).length;
    return c;
  }
  if ((m = t.match(/(\w+)-digit even numbers have an odd digit in the tens place/))) {
    const L = lengthWord(m[1]);
    return count(10 ** (L - 1), 10 ** L - 1, (n) => n % 2 === 0 && Math.floor(n / 10) % 2 === 1);
  }
  if ((m = t.match(/(\w+)[- ]digit(?:ed)? (odd |even )?numbers? (?:are there|is there)/i))) {
    const L = lengthWord(m[1]);
    const par = m[2]?.trim();
    return count(10 ** (L - 1), 10 ** L - 1, (n) => !par || n % 2 === (par === 'odd' ? 1 : 0));
  }
  if ((m = t.match(/(\w+)-digit numbers less than (\d+) can be formed using the digits ([\d, and]+) each only once/))) {
    const L = lengthWord(m[1]);
    const pool = (m[3].match(/\d/g) ?? []).map(Number);
    return count(10 ** (L - 1), Math.min(10 ** L - 1, Number(m[2]) - 1), (n) => usesOnce(n, pool));
  }
  if ((m = t.match(/digits ([\d, and]+) each only once, how many distinct (\w+)-digit numbers/))) {
    const pool = (m[1].match(/\d/g) ?? []).map(Number);
    const L = lengthWord(m[2]);
    return count(10 ** (L - 1), 10 ** L - 1, (n) => usesOnce(n, pool));
  }
  if (/all the one-digit prime numbers each only once, how many even numbers/.test(t)) {
    const pool = [2, 3, 4, 5, 6, 7, 8, 9].filter(isPrimeSlow);
    const L = pool.length;
    return count(10 ** (L - 1), 10 ** L - 1, (n) => n % 2 === 0 && usesOnce(n, pool));
  }
  if ((m = t.match(/each digit once how many different (\w+) digit numbers you can form with ([\d,]+)/))) {
    const L = lengthWord(m[1]);
    const pool = (m[2].match(/\d/g) ?? []).map(Number);
    return count(10 ** (L - 1), 10 ** L - 1, (n) => usesOnce(n, pool));
  }
  if ((m = t.match(/greatest (\w+)-digit number formed by using the digits ([\d, and]+) each only once/))) {
    const L = lengthWord(m[1]);
    const pool = (m[2].match(/\d/g) ?? []).map(Number);
    for (let n = 10 ** L - 1; n >= 10 ** (L - 1); n--) if (usesOnce(n, pool)) return n;
    return null;
  }
  if ((m = t.match(/greatest odd number formed by using the digits ([\d, and]+) each only once/))) {
    const pool = (m[1].match(/\d/g) ?? []).map(Number);
    const L = pool.length;
    for (let n = 10 ** L - 1; n >= 10 ** (L - 1); n--) if (n % 2 === 1 && usesOnce(n, pool)) return n;
    return null;
  }
  // The Easy round (G5D_COUNTING_*, scripts/authoring/g5d_counting.py), read here by walking too.
  if ((m = t.match(/numbered from 1 to (\d+)\. Every \w+ whose number is a multiple of (\d+)/))) {
    const k = Number(m[2]);
    return count(1, Number(m[1]), (n) => n % k === 0);
  }
  if ((m = t.match(/row of (\d+) \w+ is numbered from 1\. \w+ checks \w+ number (\d+) and then every \2th/))) {
    const k = Number(m[2]);
    return count(1, Number(m[1]), (n) => n % k === 0);
  }
  if ((m = t.match(/ (\d+) m long, one every (\d+) m, (?:with a post at both ends|starting at one end .* finishing at the other)/))) {
    // Every metre mark from one end (0) to the other (the length) that a post or sapling stands on.
    const g = Number(m[2]);
    return count(0, Number(m[1]), (n) => n % g === 0);
  }
  if ((m = t.match(/each of the (\d+) \w+ (?:shakes hands once with|plays exactly one game against) every other/))) {
    const people = Number(m[1]);
    let pairs = 0;
    for (let a = 1; a <= people; a++) for (let b = a + 1; b <= people; b++) pairs++;
    return pairs;
  }
  if ((m = t.match(/(\d+) kinds of [\w ]+?, (\d+) kinds of [\w ]+? and (\d+) kinds of \w+/))) {
    const [x, y, z] = [Number(m[1]), Number(m[2]), Number(m[3])];
    let ways = 0;
    for (let i = 0; i < x; i++) for (let j = 0; j < y; j++) for (let k = 0; k < z; k++) ways++;
    return ways;
  }
  if ((m = t.match(/number cards: ([\d, ]+)\. .* make a 2-digit number/))) {
    const pool = (m[1].match(/\d/g) ?? []).map(Number);
    return count(10, 99, (n) => usesOnce(n, pool));
  }
  if ((m = t.match(/numbered from 1 to (\d+)\. How many digits/)) || (m = t.match(/writes every number from 1 to (\d+) .*How many digits/))) {
    let digits = 0;
    for (let p = 1; p <= Number(m[1]); p++) digits += String(p).length;
    return digits;
  }
  return null;
}

describe('the independent count reads every gr5_counting question', () => {
  it('has a brute-force answer for all 98', () => {
    // 89 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    // 86 until 3 Jan 2027: the Easy round added 12 (G5D_COUNTING_*, scripts/authoring/build_g5_easy.py).
    expect(BANK).toHaveLength(98);
    for (const q of BANK) expect(bruteForce(q.questionText), q.id).not.toBeNull();
  });
  it('agrees with the keyed answer (the greatest-number pair: the number the key is built from)', () => {
    for (const q of BANK) {
      const n = bruteForce(q.questionText)!;
      const key = correctText(q);
      if (q.id === 'EXT_G5_WS_01_011') expect(keyedIs(key, n + 1), q.id).toBe(true);
      else if (q.id === 'EXT_G5_WS_01_012') expect(key).toContain(String(n)[2]);
      else expect(keyedIs(key, n), `${q.id}: ${key} vs ${n}`).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------------------
// Every bank question, with its lesson.
// ---------------------------------------------------------------------------------------

const COVERAGE = { lessons: 0, served: 0, refused: [] as string[], shapes: {} as Record<string, number> };

describe('counting board: every gr5_counting bank question', () => {
  for (const q of BANK) {
    const lesson = LESSONS[q.id];
    it(`${q.id}`, () => {
      expect(lesson, `${q.id} has a lesson`).toBeDefined();
      COVERAGE.lessons++;
      const living = countingFromLesson(q.id, lesson.beats, correctText(q), q.node);
      if (!living) { COVERAGE.refused.push(q.id); return; }
      COVERAGE.served++;
      const scene = living.scene;
      COVERAGE.shapes[scene.shape] = (COVERAGE.shapes[scene.shape] ?? 0) + 1;
      expect(countProblems(scene), q.id).toEqual([]);
      // The registry serves it too, as the counting board.
      const viaRegistry = livingLessonFor(q.node, q.id, lesson.beats, correctText(q));
      expect(viaRegistry?.scene.board).toBe('counting');
      // The answer is the independent count, and the key (or the lesson carries on from it).
      const brute = bruteForce(q.questionText)!;
      expect(scene.answer, q.id).toBe(brute);
      if (scene.handBack) {
        expect(scene.shape).toBe('greatest');
        expect(living.after.length, 'the lesson carries on after the number').toBeGreaterThan(0);
      } else {
        expect(keyedIs(correctText(q), scene.answer), q.id).toBe(true);
        expect(living.after).toEqual([]);
      }
      // Turns, words and the end of the scene.
      const frames = scene.lines.flatMap((l) => l.frames);
      expect(frames.filter((f) => f.ask).length).toBeLessThanOrEqual(2);
      expect(frames[0].ask).toBeUndefined();
      const plan = livingPlan(living);
      for (const line of livingSpokenLines(plan).slice(living.intro.length)) expect(FORBIDDEN.test(line), line).toBe(false);
      const cursors = cursorsOf(scene);
      const end = countBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.rows.size).toBe(scene.rows.length);
      expect(end.card).toBe(false);
      expect(end.ticks.size).toBeGreaterThan(0);
    });
  }

  it('coverage floor', () => {
    console.log('counting coverage', JSON.stringify({ ...COVERAGE, refused: COVERAGE.refused }));
    // 89 and 89 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    // Lessons 86 until 3 Jan 2027: the Easy round added 12 (G5D_COUNTING_*), which the board does not serve
    // (their lessons' question lines are not shapes it reads), so the served floor stays 86.
    expect(COVERAGE.lessons).toBe(98);
    expect(COVERAGE.served).toBeGreaterThanOrEqual(86);
    // range 60 and slots 17 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(COVERAGE.shapes.range ?? 0).toBeGreaterThanOrEqual(59);
    expect(COVERAGE.shapes.slots ?? 0).toBeGreaterThanOrEqual(15);
    expect(COVERAGE.shapes.pages ?? 0).toBeGreaterThanOrEqual(8);
    expect(COVERAGE.shapes.hunt ?? 0).toBeGreaterThanOrEqual(2);
    expect(COVERAGE.shapes.greatest ?? 0).toBeGreaterThanOrEqual(2);
  });

  it('the samples are served and in the board registry', () => {
    expect(BOARDS).toContain(countingLogic);
    expect(countingLogic.nodes.has('gr5_counting')).toBe(true);
    expect(countingLogic.samples.length).toBeGreaterThanOrEqual(10);
    expect(countingLogic.samples).not.toContain('EXT_G5_WS_B2_007');
    for (const id of countingLogic.samples) expect(served(id).board).toBe('counting');
  });
});

// ---------------------------------------------------------------------------------------
// The reader keeps out what it cannot be sure of.
// ---------------------------------------------------------------------------------------

describe('counting reader: what it refuses', () => {
  const q = BANK.find((x) => x.id === 'PH3_EXT_G5_WS_01_014_03_b')!;
  const beats = LESSONS[q.id].beats;

  it('another chapter', () => {
    expect(countingFromLesson(q.id, beats, correctText(q), 'gr5_mixed')).toBeNull();
  });
  it('a key that is not the count', () => {
    expect(countingFromLesson(q.id, beats, '21', q.node)).toBeNull();
  });
  it('a lesson that answers before it works', () => {
    const answerFirst = [beats[0], beats[beats.length - 2], ...beats.slice(1)];
    expect(countingFromLesson(q.id, answerFirst, correctText(q), q.node)).toBeNull();
  });
  it('a lesson whose working disagrees with the board (a different last term)', () => {
    const changed = JSON.parse(JSON.stringify(beats).split('first 101').join('first 103')) as TeachBeat[];
    expect(countingFromLesson(q.id, changed, correctText(q), q.node)).toBeNull();
  });
  it('a lesson with no given line', () => {
    const noGiven = beats.map((b) => ({ ...b, board: (b.board ?? []).filter((op) => !(op.op === 'write' && op.tone === 'given')) }));
    expect(countingFromLesson(q.id, noGiven, correctText(q), q.node)).toBeNull();
  });
  it('a pool question whose lesson writes a product the key does not match', () => {
    const p = BANK.find((x) => x.id === 'EXT_G5_WS_01_015')!;
    const changed = JSON.parse(JSON.stringify(LESSONS[p.id].beats).split('= 18').join('= 24')) as TeachBeat[];
    expect(countingFromLesson(p.id, changed, correctText(p), p.node)).toBeNull();
  });
});

// ---------------------------------------------------------------------------------------
// Hand-picked scenes, one or more per shape, and the generator's refusals.
// ---------------------------------------------------------------------------------------

describe('counting generator: shapes', () => {
  it('A: odd from 100 to 140, runs of ten', () => {
    const s = must({ id: 'a', shape: 'range', from: 100, to: 140, inclusive: true, wording: 'from', rule: { kind: 'odd' }, check: 'runs' });
    expect(s.range).toMatchObject({ first: 101, last: 139, gap: 38, jumps: 19, count: 20, drawn: 'short', check: { kind: 'runs', runs: 4, extra: 0 } });
    expect(s.answer).toBe(20);
    expect(countProblems(s)).toEqual([]);
  });
  it('A: even from 100 to 130, the top bound adds one', () => {
    const s = must({ id: 'a2', shape: 'range', from: 100, to: 130, inclusive: true, wording: 'from', rule: { kind: 'even' }, check: 'runs' });
    expect(s.range?.check).toEqual({ kind: 'runs', runs: 3, extra: 1 });
    expect(s.answer).toBe(16);
    expect(countProblems(s)).toEqual([]);
  });
  it('B: multiples of 3 between 60 and 100 leave both ends out', () => {
    const s = must({ id: 'b', shape: 'range', from: 60, to: 100, inclusive: false, wording: 'between', rule: { kind: 'multiple', k: 3 }, check: 'span' });
    expect(s.range).toMatchObject({ first: 63, last: 99, count: 13, n: 21, m: 33 });
    expect(s.rows.find((r) => r.kind === 'span')?.text).toBe('33 − 21 + 1 = 13');
    expect(countProblems(s)).toEqual([]);
  });
  it('B: 50 to 100 by 6, every term listed', () => {
    const s = must({ id: 'b2', shape: 'range', from: 50, to: 100, inclusive: true, wording: 'from', rule: { kind: 'multiple', k: 6 }, check: 'list' });
    expect(s.range?.check).toEqual({ kind: 'list', terms: [54, 60, 66, 72, 78, 84, 90, 96] });
    expect(s.range?.drawn).toBe('all');
    expect(countProblems(s)).toEqual([]);
  });
  it('B: 10 to 210 by 3, the times-table check', () => {
    const s = must({ id: 'b3', shape: 'range', from: 10, to: 210, inclusive: true, wording: 'from', rule: { kind: 'multiple', k: 3 }, check: 'less' });
    expect(s.rows.find((r) => r.kind === 'less')?.text).toBe('70 − 3 = 67');
    expect(s.answer).toBe(67);
    expect(countProblems(s)).toEqual([]);
  });
  it('C: 4-digit odd numbers, slots then halving', () => {
    const s = must({ id: 'c', shape: 'slots', length: 4, parity: 'odd', check: 'halve' });
    expect(s.rows.find((r) => r.kind === 'product')?.text).toBe('9 × 10 × 10 × 5 = 4500');
    expect(s.slots?.check).toEqual({ kind: 'halve', smallest: 1000, largest: 9999, all: 9000, half: true });
    expect(countProblems(s)).toEqual([]);
  });
  it('C: 2-digit even numbers with an odd tens digit, one group listed', () => {
    const s = must({ id: 'c2', shape: 'slots', length: 2, parity: 'even', perPlace: { 1: 'odd' }, check: 'group' });
    expect(s.answer).toBe(25);
    expect(s.slots?.check).toMatchObject({ kind: 'group', group: [10, 12, 14, 16, 18], groups: 5 });
    expect(countProblems(s)).toEqual([]);
  });
  it('D: 7, 0, 3, 9 each once: zero cannot lead, an example path', () => {
    const s = must({ id: 'd', shape: 'slots', length: 4, pool: [7, 0, 3, 9], check: 'group' });
    expect(s.answer).toBe(18);
    expect(s.slots?.slots.map((x) => x.count)).toEqual([3, 3, 2, 1]);
    expect(s.slots?.example).toEqual({ th: 7 });
    expect(countProblems(s)).toEqual([]);
  });
  it('D: below 5000 with 2, 5, 0, 8: one fixed box, all six listed', () => {
    const s = must({ id: 'd2', shape: 'slots', length: 4, pool: [2, 5, 0, 8], below: 5000, check: 'list' });
    expect(s.slots?.slots[0]).toMatchObject({ rule: 'fixed', count: 1 });
    expect(s.slots?.check).toEqual({ kind: 'list', numbers: [2058, 2085, 2508, 2580, 2805, 2850] });
    expect(countProblems(s)).toEqual([]);
  });
  it('D: even numbers from 2, 3, 5, 7: the units box goes first', () => {
    const s = must({ id: 'd3', shape: 'slots', length: 4, pool: [2, 3, 5, 7], parity: 'even', check: 'list' });
    const first = s.slots!.slots.find((x) => x.order === 0)!;
    expect(first).toMatchObject({ place: 0, rule: 'parity', count: 1 });
    expect(s.answer).toBe(6);
    expect(countProblems(s)).toEqual([]);
  });
  it('E: greatest odd from 5, 8, 0, 7, 4, with the rival', () => {
    const s = must({ id: 'e', shape: 'greatest', pool: [5, 8, 0, 7, 4], rule: 'odd', rival: true });
    expect(s.greatest).toMatchObject({ number: 87405, rival: 85407 });
    expect(s.handBack).toBe(true);
    expect(countProblems(s)).toEqual([]);
  });
  it('F: a book of 150 pages', () => {
    const s = must({ id: 'f', shape: 'pages', pages: 150 });
    expect(s.pages?.bands.map((b) => [b.lo, b.hi, b.total])).toEqual([[1, 9, 9], [10, 99, 180], [100, 150, 153]]);
    expect(s.answer).toBe(342);
    expect(countProblems(s)).toEqual([]);
  });
  it('F: a book of 75 pages has two bands', () => {
    const s = must({ id: 'f2', shape: 'pages', pages: 75 });
    expect(s.pages?.bands).toHaveLength(2);
    expect(s.answer).toBe(141);
    expect(countProblems(s)).toEqual([]);
  });
  it('G: 7s in the primes to 100', () => {
    const s = must({ id: 'g', shape: 'hunt', digit: 7, lo: 1, hi: 100 });
    const units = s.hunt!.bands.find((b) => b.id === 'units')!;
    expect(units.kept).toEqual([7, 17, 37, 47, 67, 97]);
    expect(units.struck.map((x) => x.n)).toEqual([27, 57, 77, 87]);
    expect(s.answer).toBe(9);
    expect(countProblems(s)).toEqual([]);
  });

  it('refuses what it cannot teach truthfully', () => {
    // The number of choices for a box depends on what went before (fewest choices first fails).
    expect(whyNotCount({ id: 'r1', shape: 'slots', length: 4, pool: [0, 1, 2, 3], parity: 'even', check: 'list' })).toMatch(/depends on what went before/);
    // Too many terms to list.
    expect(whyNotCount({ id: 'r2', shape: 'range', from: 1, to: 201, inclusive: true, wording: 'from', rule: { kind: 'multiple', k: 3 }, check: 'list' })).toMatch(/too many terms/);
    // Runs of ten only fit odd and even ranges that are whole tens.
    expect(whyNotCount({ id: 'r3', shape: 'range', from: 1, to: 31, inclusive: true, wording: 'from', rule: { kind: 'multiple', k: 4 }, check: 'runs' })).toMatch(/runs of ten/);
    expect(whyNotCount({ id: 'r4', shape: 'range', from: 1, to: 35, inclusive: true, wording: 'from', rule: { kind: 'odd' }, check: 'runs' })).toMatch(/runs of ten/);
    // "Between" never counts its ends.
    expect(whyNotCount({ id: 'r5', shape: 'range', from: 60, to: 100, inclusive: true, wording: 'between', rule: { kind: 'multiple', k: 3 }, check: 'span' })).toMatch(/between/);
    // A book over 999 pages, a hunt past 100, a pool of six.
    expect(whyNotCount({ id: 'r6', shape: 'pages', pages: 1200 })).toMatch(/999/);
    expect(whyNotCount({ id: 'r7', shape: 'hunt', digit: 7, lo: 1, hi: 200 })).toMatch(/1 to 100/);
    expect(whyNotCount({ id: 'r8', shape: 'slots', length: 4, pool: [1, 2, 3, 4, 5, 6], check: 'group' })).toMatch(/at most five/);
    // Halving needs a run with no condition on a place.
    expect(whyNotCount({ id: 'r9', shape: 'slots', length: 2, parity: 'even', perPlace: { 1: 'odd' }, check: 'halve' })).toMatch(/whole run/);
    // Greatest with too few digits.
    expect(whyNotCount({ id: 'r10', shape: 'greatest', pool: [1, 2] })).toMatch(/three to five/);
  });
});

// ---------------------------------------------------------------------------------------
// Mutations: each truth rule catches a scene broken in its own way.
// ---------------------------------------------------------------------------------------

function allFrames(s: CountScene): CountFrame[] {
  return s.lines.flatMap((l) => l.frames);
}

function rowOf(s: CountScene, kind: CountRow['kind']): CountRow {
  const r = s.rows.find((x) => x.kind === kind);
  if (!r) throw new Error(`no ${kind} row`);
  return r;
}

/** Change one number on a row, keeping its text in step with its tokens. */
function setToken(r: CountRow, tokenId: string, text: string): void {
  const t = r.tokens.find((x) => x.id === tokenId);
  if (!t) throw new Error(`no token ${tokenId}`);
  t.text = text;
  r.text = r.tokens.map((x) => x.text).join(' ');
}

function flags(base: CountScene, mutate: (s: CountScene) => void, pattern: RegExp): void {
  const s = clone(base);
  mutate(s);
  const problems = countProblems(s);
  expect(problems.some((p) => pattern.test(p)), `${pattern} in ${JSON.stringify(problems)}`).toBe(true);
}

describe('counting truth rules: mutations', () => {
  const runs = served('PH3_EXT_G5_WS_01_014_03_b'); // odd 100 to 140
  const less = served('PH3_EXT_G5_WS_B2_025_01'); // 10 to 210 by 3
  const span = served('EXT_G5_WS_B4_003'); // between 60 and 100
  const list = served('PH3_EXT_G5_WS_01_003_01'); // 50 to 100 by 6
  const halve = served('PH3_EXT_G5_WS_01_016_03'); // 4-digit odd
  const group = served('EXT_G5_WS_01_015'); // 7, 0, 3, 9
  const listed = served('EXT_G5_WS_01_016'); // below 5000
  const pages = served('PH3_EXT_G5_WS_01_012_02'); // 150 pages
  const hunt = served('EXT_G5_WS_B4_018'); // 7s in primes
  const greatest = served('EXT_G5_WS_01_012'); // greatest odd

  it('the unmutated scenes pass', () => {
    for (const s of [runs, less, span, list, halve, group, listed, pages, hunt, greatest]) expect(countProblems(s)).toEqual([]);
  });

  // Every scene.
  it('G1: the count is the walk', () => {
    flags(runs, (s) => { s.range!.count = 21; s.answer = 21; }, /G1/);
    flags(halve, (s) => { s.slots!.product = 4501; s.answer = 4501; }, /G1/);
    flags(pages, (s) => { s.pages!.total = 343; s.answer = 343; }, /G1/);
  });
  it('G2: the formula on the board is the count (jumps + 1, the box product)', () => {
    flags(runs, (s) => { s.range!.jumps = 20; }, /R3|R4/);
    flags(halve, (s) => { s.slots!.slots[1].count = 9; }, /S1|G1/);
  });
  it('G3: one ring, on the answer', () => {
    flags(runs, (s) => { for (const f of allFrames(s)) if (f.ringRow) f.ringRow = rowOf(s, 'jumps').id; }, /ringed value is not the answer/);
    flags(runs, (s) => { for (const f of allFrames(s)) delete f.ringRow; }, /exactly one ringed row/);
    flags(greatest, (s) => { s.handBack = false; }, /hands back/);
    flags(runs, (s) => { s.handBack = true; }, /only the greatest-number scene hands back/);
  });
  it('G4: every row is true', () => {
    flags(runs, (s) => setToken(rowOf(s, 'gap'), 'v', '40'), /is not true/);
    flags(pages, (s) => setToken(rowOf(s, 'sum'), 'v', '343'), /is not true/);
  });
  it('G4: every number on a row says where it came from, and it matches', () => {
    flags(runs, (s) => { for (const f of allFrames(s)) if (f.rows?.includes(rowOf(s, 'gap').id)) delete f.from; }, /does not say where it came from/);
    flags(less, (s) => {
      const r = rowOf(s, 'count');
      for (const f of allFrames(s)) if (f.rows?.includes(r.id) && f.from) {
        const key = Object.keys(f.from).find((k) => k.endsWith(':a'));
        if (key) f.from[key] = [tokenKey(rowOf(s, 'gap').id, 'v')];
      }
    }, /comes from/);
  });
  it('G4: a number formed is its boxes\' digits', () => {
    flags(greatest, (s) => { const r = rowOf(s, 'number'); setToken(r, r.tokens[0].id, '87450'); }, /boxes' digits|not true/);
  });
  it('G5: kind words, no symbols, no stray numbers', () => {
    flags(runs, (s) => { allFrames(s)[1].say += ' That was wrong.'; }, /unkind word/);
    flags(runs, (s) => { allFrames(s)[1].say += ' 2 × 2.'; }, /symbol/);
    flags(runs, (s) => { allFrames(s)[1].say += ' Or 777.'; }, /777 is said/);
  });
  it('G6: turns', () => {
    flags(runs, (s) => { allFrames(s)[0].ask = allFrames(s).find((f) => f.ask)!.ask; }, /first frame cannot be a turn/);
    flags(runs, (s) => { const a = allFrames(s).find((f) => f.ask)!.ask!; a.choices[1] = a.choices[0]; }, /choices repeat/);
    flags(runs, (s) => { const a = allFrames(s).find((f) => f.ask)!.ask!; a.answer = 5; }, /no right choice/);
    flags(runs, (s) => { const a = allFrames(s).find((f) => f.ask)!.ask!; a.ifNot = 'That is incorrect.'; }, /kind/);
    flags(runs, (s) => { const fs = allFrames(s); const a = fs.find((f) => f.ask)!.ask!; fs[2].ask = a; fs[3].ask = a; }, /more than two turns/);
    flags(runs, (s) => { const a = allFrames(s).find((f) => f.ask)!.ask!; a.lopsided = { [a.answer]: { kind: 'noFirstChip' } }; }, /drawn miss on the right choice/);
    flags(runs, (s) => { const fr = s.lines.find((l) => l.kind === 'fence')!.frames.find((f) => f.ask)!; fr.ask!.answer = (fr.ask!.answer + 1) % fr.ask!.choices.length; }, /G6/);
  });
  it('G7: ids exist, rows are written once, it ends on a ticked check with the card down', () => {
    flags(runs, (s) => { allFrames(s)[1].rows = ['nope']; }, /unknown row/);
    flags(runs, (s) => { const fs = allFrames(s); const r = fs.find((f) => f.rows?.length)!.rows![0]; fs[fs.length - 1].rows = [r]; }, /written twice/);
    flags(runs, (s) => { const fs = allFrames(s); delete fs[fs.length - 1].tick; }, /ticked check/);
    flags(runs, (s) => { const fs = allFrames(s); fs[fs.length - 1].card = true; }, /card is still up/);
    flags(runs, (s) => { allFrames(s)[1].show = ['nope']; }, /unknown picture part/);
  });

  // Range strip.
  it('R1: the first and last terms fit and lie inside', () => {
    flags(runs, (s) => { s.range!.first = 100; }, /R1/);
    flags(span, (s) => { s.range!.last = 100; }, /R1/);
  });
  it('R2: nothing fits before the first or after the last', () => {
    flags(runs, (s) => { s.range!.first = 103; }, /R2/);
    flags(runs, (s) => { s.range!.last = 137; }, /R2/);
  });
  it('R3: the step and the jumps', () => {
    flags(runs, (s) => { s.range!.step = 4; }, /R3/);
    flags(runs, (s) => { s.range!.gap = 36; }, /R3/);
  });
  it('R4: the count is jumps + 1 (the fence post)', () => {
    flags(runs, (s) => { s.range!.count = s.range!.jumps; }, /R4/);
  });
  it('R5: the first frame says whether the ends count', () => {
    flags(runs, (s) => { const f = allFrames(s)[0]; f.say = f.say.replace(/From means both ends count, if they fit\./, 'Here we go.'); }, /R5/);
    flags(span, (s) => { s.range!.inclusive = true; }, /R5/);
  });
  it('R6: every jump drawn only when there are 12 or fewer', () => {
    flags(runs, (s) => { s.range!.drawn = 'all'; }, /R6/);
    flags(list, (s) => { s.range!.drawn = 'short'; }, /R6/);
  });
  it('R7: the fence-post strip is true', () => {
    flags(runs, (s) => { s.range!.fence = [1, 3, 6]; }, /R7/);
    flags(less, (s) => { s.range!.fence = [3, 6, 10]; }, /R7/);
  });
  it('R8: the check is true', () => {
    flags(runs, (s) => { const c = s.range!.check; if (c.kind === 'runs') c.extra = 1; }, /R8/);
    flags(less, (s) => { const c = s.range!.check; if (c.kind === 'less') c.t = 4; }, /R8/);
    flags(span, (s) => { const c = s.range!.check; if (c.kind === 'span') c.n = 20; }, /R8/);
    flags(list, (s) => { const c = s.range!.check; if (c.kind === 'list') c.terms = c.terms.slice(1); }, /R8/);
    flags(less, (s) => { s.range!.n = 5; }, /R8/);
  });

  // Digit slots.
  it('S1: each box count matches its drawn list', () => {
    flags(halve, (s) => { const u = s.slots!.slots.find((x) => x.place === 0)!; u.choices = { kind: 'digits', digits: [1, 3, 5, 7] }; }, /S1/);
  });
  it('S2: the first box never offers 0', () => {
    flags(halve, (s) => { s.slots!.slots[0].choices = { kind: 'range', lo: 0, hi: 8 }; }, /S2/);
  });
  it('S3: each list is exactly the digits its place allows', () => {
    flags(halve, (s) => { const u = s.slots!.slots.find((x) => x.place === 0)!; u.choices = { kind: 'digits', digits: [0, 2, 4, 6, 8] }; }, /S3/);
  });
  it('S4: digits used once: the product rule holds and the example path is honest', () => {
    flags(group, (s) => { s.slots!.example = { th: 0 }; }, /S4/);
    flags(group, (s) => { const a = s.slots!.slots[1]; a.choices = { kind: 'digits', digits: [0, 3, 7] }; }, /S4/);
    flags(group, (s) => { const xs = s.slots!.slots; const n = xs.length; xs.forEach((x, i) => { x.order = n - 1 - i; }); }, /S4|S5/);
  });
  it('S5: boxes with a rule are filled first, fewest choices first, then left to right', () => {
    flags(halve, (s) => { const xs = s.slots!.slots; const a = xs.find((x) => x.order === 0)!; const b = xs.find((x) => x.order === 1)!; a.order = 1; b.order = 0; }, /S5/);
    flags(halve, (s) => { const xs = s.slots!.slots; const a = xs.find((x) => x.order === 2)!; const b = xs.find((x) => x.order === 3)!; a.order = 3; b.order = 2; }, /S5/);
  });
  it('S6: the product of the boxes is the walk', () => {
    flags(listed, (s) => { s.slots!.product = 7; s.answer = 7; }, /G1/);
  });
  it('S7: the check is true (halving, one group, the full list)', () => {
    flags(halve, (s) => { const c = s.slots!.check; if (c.kind === 'halve') c.half = false; }, /halve|count/);
    flags(group, (s) => { const c = s.slots!.check; if (c.kind === 'group') c.group = c.group.slice(1); }, /S7/);
    flags(group, (s) => { const c = s.slots!.check; if (c.kind === 'group') c.groups = 4; }, /S7/);
    flags(listed, (s) => { const c = s.slots!.check; if (c.kind === 'list') c.numbers = [...c.numbers.slice(1), 5028]; }, /S7/);
  });

  // Page bands.
  it('P1: the bands are 1–9, 10–99, 100–P with no gap', () => {
    flags(pages, (s) => { s.pages!.bands[1].hi = 98; }, /P1/);
    flags(pages, (s) => { s.pages!.bands[2].lo = 101; }, /P1/);
  });
  it('P2: each band holds pages of one length, and its sample page is in it', () => {
    flags(pages, (s) => { s.pages!.bands[1].sample = 7; }, /P2/);
  });
  it('P3: each band total is pages × digits', () => {
    flags(pages, (s) => { s.pages!.bands[2].total = 150; }, /P3/);
  });

  // Digit hunt.
  it('L1: the chips are every number ending in the digit, and the primes with it in the tens', () => {
    flags(hunt, (s) => { const u = s.hunt!.bands.find((b) => b.id === 'units')!; u.chips = u.chips.filter((n) => n !== 97); }, /L1/);
    flags(hunt, (s) => { const t = s.hunt!.bands.find((b) => b.id === 'tens')!; t.kept = [71, 73]; t.chips = [71, 73]; }, /L1/);
  });
  it('L2: struck chips are not prime, with two true factors; kept chips are prime', () => {
    flags(hunt, (s) => { const u = s.hunt!.bands.find((b) => b.id === 'units')!; u.struck[0] = { n: 27, factors: [2, 13] }; }, /L2/);
    flags(hunt, (s) => { const u = s.hunt!.bands.find((b) => b.id === 'units')!; u.kept = [...u.kept, 77].sort((a, b) => a - b); u.struck = u.struck.filter((x) => x.n !== 77); }, /L2/);
  });
  it('L3: the kept chips give the walk', () => {
    flags(hunt, (s) => { s.hunt!.total = 10; s.answer = 10; }, /L3/);
  });

  // Greatest.
  it('E1: the number uses each digit once, keeps its rule and is its boxes', () => {
    flags(greatest, (s) => { s.greatest!.digits = [8, 7, 4, 5, 0]; s.greatest!.number = 87450; s.answer = 87450; }, /E1/);
    flags(greatest, (s) => { s.greatest!.fillOrder = [0, 1, 2, 3, 4]; }, /E1/);
  });
  it('E2: it is the greatest, and the rival is smaller', () => {
    flags(greatest, (s) => { s.greatest!.digits = [8, 4, 7, 0, 5]; s.greatest!.number = 84705; s.answer = 84705; }, /E2/);
    flags(greatest, (s) => { s.greatest!.rival = 88405; }, /E2/);
  });
});
