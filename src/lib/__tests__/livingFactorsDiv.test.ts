/**
 * The multiples strip and the sieve: the factor board's scenes for divisibility questions
 * (src/lib/living/factors/divTypes.ts). Shapes, refusals, one mutation test for every truth
 * rule (each must make stripProblems or sieveProblems speak up), the bank-wide run over the
 * factor topics (exactly the lessons listed are newly served), the layout, and an independent
 * check of every newly served lesson that shares no code with the board: its own reading of
 * the question text and its own brute-force arithmetic, agreeing with the scene and the key.
 */

import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { livingLessonFor } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import { factorLogic } from '@/lib/living/factors/logic';
import type { DivLine, SieveScene, StripScene } from '@/lib/living/factors/divTypes';
import { buildStripScene, whyNotStrip, type StripInput } from '@/lib/living/factors/stripBuild';
import { stripProblems } from '@/lib/living/factors/stripChecks';
import { buildSieveScene, whyNotSieve, type SieveInput } from '@/lib/living/factors/sieveBuild';
import { sieveProblems } from '@/lib/living/factors/sieveChecks';
import { stripFromLesson, sieveFromLesson } from '@/lib/living/factors/divFromLesson';
import {
  CELL_FONT, CHIP_FONT, DIV_FIT_MAX, DIV_W, LINE_MAX, MEET_FONT, ROW_FONT, TRACK_FONT, VALUE_FONT, divLayout, divRowWidth, numWidth,
} from '@/lib/living/factors/divLayout';

const clone = <T,>(s: T): T => JSON.parse(JSON.stringify(s)) as T;

function strip(input: StripInput): StripScene {
  const scene = buildStripScene(input);
  if (!scene) throw new Error(whyNotStrip(input) ?? 'no scene');
  return scene;
}

function sieve(input: SieveInput): SieveScene {
  const scene = buildSieveScene(input);
  if (!scene) throw new Error(whyNotSieve(input) ?? 'no scene');
  return scene;
}

// ── Independent arithmetic: shares nothing with the board ──────────────────────

function iPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}
const iAll = (n: number, ds: number[]) => ds.every((d) => n % d === 0);
const iRange = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const iDigitSum = (n: number) => String(n).split('').reduce((t, d) => t + Number(d), 0);
const iReverse = (n: number) => Number(String(n).split('').reverse().join(''));
/** Numbers in a text: "2,009" → 2009. */
const iNums = (s: string) => (s.match(/\d[\d,]*/g) ?? []).map((x) => Number(x.replace(/,/g, '')));
const WORDS: Record<string, number> = { two: 2, three: 3, four: 4 };

// ── Strip shapes ────────────────────────────────────────────────────────────────

const STRIP_SHAPES: Array<[string, StripInput, number, () => number]> = [
  ['greatest 3-digit multiple of 57', { id: 'a1', shape: 'below', divisors: [57], bound: 999, strict: false, givens: [999, 57] }, 969,
    () => Math.max(...iRange(100, 999).filter((n) => n % 57 === 0))],
  ['smallest 4-digit multiple of 57', { id: 'a2', shape: 'from', divisors: [57], bound: 1000, givens: [1000, 57] }, 1026,
    () => Math.min(...iRange(1000, 9999).filter((n) => n % 57 === 0))],
  ['least to add to 555 for 12', { id: 'a3', shape: 'add', divisors: [12], bound: 555, givens: [555, 12] }, 9,
    () => iRange(0, 12).find((x) => (555 + x) % 12 === 0)!],
  ['largest multiple of 4 and 9 between 300 and 400, digit sum', { id: 'a4', shape: 'below', divisors: [4, 9], bound: 400, strict: true, above: 300, digitSum: true, givens: [4, 9, 300, 400] }, 18,
    () => iDigitSum(Math.max(...iRange(301, 399).filter((n) => iAll(n, [4, 9]))))],
  ['between 40 and 60, groups of 3 and 5', { id: 'a5', shape: 'between', divisors: [3, 5], range: { lo: 40, loIn: false, hi: 60, hiIn: false }, givens: [3, 5, 40, 60] }, 45,
    () => iRange(41, 59).filter((n) => iAll(n, [3, 5]))[0]],
  ['more than 50, fewer than 80, groups of 2, 3, 5', { id: 'a6', shape: 'between', divisors: [2, 3, 5], range: { lo: 50, loIn: false, hi: 80, hiIn: false }, givens: [2, 3, 5, 50, 80] }, 60,
    () => iRange(51, 79).filter((n) => iAll(n, [2, 3, 5]))[0]],
  ['one short of 4, 5 and 6', { id: 'a7', shape: 'short', divisors: [4, 5, 6], remainders: [3, 4, 5], givens: [4, 5, 6, 3, 4, 5] }, 59,
    () => iRange(1, 1000).find((n) => n % 4 === 3 && n % 5 === 4 && n % 6 === 5)!],
  ['1 to 100 by 4 and 6', { id: 'a8', shape: 'count', divisors: [4, 6], range: { lo: 1, loIn: true, hi: 100, hiIn: true }, givens: [4, 6, 1, 100] }, 8,
    () => iRange(1, 100).filter((n) => iAll(n, [4, 6])).length],
  ['100 to 200 by 3 but not 6', { id: 'a9', shape: 'count', divisors: [3], but: 6, range: { lo: 100, loIn: true, hi: 200, hiIn: true }, givens: [3, 6, 100, 200] }, 16,
    () => iRange(100, 200).filter((n) => n % 3 === 0 && n % 6 !== 0).length],
  ['below 2009 by 4 and 6', { id: 'b1', shape: 'count', divisors: [4, 6], range: { lo: 1, loIn: true, hi: 2009, hiIn: false }, givens: [4, 6, 1, 2009] }, 167,
    () => iRange(1, 2008).filter((n) => iAll(n, [4, 6])).length],
  ['2-digit numbers by 2, 3 and 4', { id: 'b2', shape: 'count', divisors: [2, 3, 4], range: { lo: 10, loIn: true, hi: 99, hiIn: true }, givens: [2, 3, 4, 10, 99] }, 8,
    () => iRange(10, 99).filter((n) => iAll(n, [2, 3, 4])).length],
  ['3-digit numbers by 2, 5 and 8', { id: 'b3', shape: 'count', divisors: [2, 5, 8], range: { lo: 100, loIn: true, hi: 999, hiIn: true }, givens: [2, 5, 8, 100, 999] }, 22,
    () => iRange(100, 999).filter((n) => iAll(n, [2, 5, 8])).length],
];

describe('multiples strip: shapes', () => {
  for (const [name, input, value, brute] of STRIP_SHAPES) {
    it(`${name} = ${value}`, () => {
      const scene = strip(input);
      expect(scene.answer).toBe(value);
      expect(brute()).toBe(value);
      expect(stripProblems(scene)).toEqual([]);
      expect(factorLogic.problems(scene)).toEqual([]);
      expect(cursorsOf(scene).filter((c) => scene.lines[c.line].frames[c.frame].ask).length).toBeLessThanOrEqual(2);
    });
  }
});

// ── Sieve shapes ────────────────────────────────────────────────────────────────

const SIEVE_SHAPES: Array<[string, SieveInput, number, () => number]> = [
  ['primes from 91 to 99', { id: 'p1', shape: 'count', source: { kind: 'range', lo: 91, hi: 99 }, primes: true, clues: [], givens: [90, 100] }, 1,
    () => iRange(91, 99).filter(iPrime).length],
  ['primes from 2 to 49', { id: 'p2', shape: 'count', source: { kind: 'range', lo: 2, hi: 49 }, primes: true, clues: [], givens: [1, 50] }, 15,
    () => iRange(2, 49).filter(iPrime).length],
  ['odd primes from 2 to 99', { id: 'p3', shape: 'odd', source: { kind: 'range', lo: 2, hi: 99 }, primes: true, clues: [], givens: [1, 100] }, 24,
    () => iRange(2, 99).filter((n) => iPrime(n) && n % 2 === 1).length],
  ['even primes from 2 to 99', { id: 'p4', shape: 'even', source: { kind: 'range', lo: 2, hi: 99 }, primes: true, clues: [], givens: [1, 100] }, 1,
    () => iRange(2, 99).filter((n) => iPrime(n) && n % 2 === 0).length],
  ['the one that is not prime', { id: 'p5', shape: 'outlier', source: { kind: 'list', values: [13, 17, 19, 23, 27, 29] }, primes: true, clues: [], givens: [13, 17, 19, 23, 27, 29] }, 27,
    () => [13, 17, 19, 23, 27, 29].find((n) => !iPrime(n))!],
  ['primes made of prime digits', { id: 'p6', shape: 'digits', source: { kind: 'digits', digits: [2, 3, 5, 7] }, primes: true, clues: [], givens: [] }, 4,
    () => iRange(10, 99).filter((n) => iPrime(n) && iPrime(Math.floor(n / 10)) && iPrime(n % 10)).length],
  ['primes from 51 to 99 still prime reversed', { id: 'p7', shape: 'reverse', source: { kind: 'range', lo: 51, hi: 99 }, primes: true, clues: [], givens: [50, 100] }, 4,
    () => iRange(51, 99).filter((n) => iPrime(n) && iPrime(iReverse(n))).length],
  ['a prime from 41 to 49 leaving 1 in 3s', { id: 'p8', shape: 'clue', source: { kind: 'range', lo: 41, hi: 49 }, primes: true, clues: [{ kind: 'remainder', d: 3, r: 1 }], givens: [40, 50, 3, 1] }, 43,
    () => iRange(41, 49).filter((n) => iPrime(n) && n % 3 === 1)[0]],
  ['multiples of 5 below 50, 1 left in 2s and in 3s', { id: 'p9', shape: 'clue', source: { kind: 'multiples', step: 5, below: 50 }, primes: false, clues: [{ kind: 'remainder', d: 2, r: 1 }, { kind: 'remainder', d: 3, r: 1 }], givens: [2, 1, 3, 1, 5, 0, 50] }, 25,
    () => iRange(1, 49).filter((n) => n % 5 === 0 && n % 2 === 1 && n % 3 === 1)[0]],
  ['how many of 7, 11, 17 go into 2023', { id: 'q1', shape: 'divides', source: { kind: 'list', values: [7, 11, 17] }, primes: false, clues: [{ kind: 'divides', n: 2023 }], givens: [2023, 7, 11, 17] }, 2,
    () => [7, 11, 17].filter((d) => 2023 % d === 0).length],
  ['which of 6, 12, 14, 16 cannot share 84', { id: 'q2', shape: 'cannot', source: { kind: 'list', values: [6, 12, 14, 16] }, primes: false, clues: [{ kind: 'divides', n: 84 }], givens: [84, 6, 12, 14, 16] }, 16,
    () => [6, 12, 14, 16].find((d) => 84 % d !== 0)!],
];

describe('sieve: shapes', () => {
  for (const [name, input, value, brute] of SIEVE_SHAPES) {
    it(`${name} = ${value}`, () => {
      const scene = sieve(input);
      expect(scene.answer).toBe(value);
      expect(brute()).toBe(value);
      expect(sieveProblems(scene)).toEqual([]);
      expect(factorLogic.problems(scene)).toEqual([]);
      expect(cursorsOf(scene).filter((c) => scene.lines[c.line].frames[c.frame].ask).length).toBeLessThanOrEqual(2);
    });
  }

  it('writes the lesson\'s own words on the answer when they fit', () => {
    const scene = sieve({ ...SIEVE_SHAPES[7][1], words: { text: 'coins', at: 'after', eq: false } });
    expect(scene.lines.find((l) => l.kind === 'result')?.text).toBe('43 coins');
    expect(sieveProblems(scene)).toEqual([]);
  });
});

// ── Refusals ────────────────────────────────────────────────────────────────────

describe('refusals: the ordinary lesson plays', () => {
  it('a strip with no single answer, or too far to draw', () => {
    expect(buildStripScene({ id: 'r1', shape: 'between', divisors: [3, 5], range: { lo: 10, loIn: false, hi: 50, hiIn: false }, givens: [] })).toBeNull();
    expect(buildStripScene({ id: 'r2', shape: 'add', divisors: [12], bound: 552, givens: [552, 12] })).toBeNull();
    expect(buildStripScene({ id: 'r3', shape: 'short', divisors: [4, 5], remainders: [3, 3], givens: [] })).toBeNull();
    expect(buildStripScene({ id: 'r4', shape: 'count', divisors: [17, 19], range: { lo: 1, loIn: true, hi: 1000, hiIn: true }, givens: [] })).toBeNull();
    expect(buildStripScene({ id: 'r5', shape: 'below', divisors: [1], bound: 99, givens: [] })).toBeNull();
  });

  it('a sieve too big for a phone, or with no single answer', () => {
    expect(buildSieveScene({ id: 's1', shape: 'count', source: { kind: 'range', lo: 1, hi: 150 }, primes: true, clues: [], givens: [] })).toBeNull();
    expect(buildSieveScene({ id: 's2', shape: 'clue', source: { kind: 'range', lo: 40, hi: 49 }, primes: false, clues: [{ kind: 'remainder', d: 3, r: 1 }], givens: [] })).toBeNull();
    expect(buildSieveScene({ id: 's3', shape: 'outlier', source: { kind: 'list', values: [9, 13, 15] }, primes: true, clues: [], givens: [] })).toBeNull();
    expect(buildSieveScene({ id: 's4', shape: 'count', source: { kind: 'list', values: iRange(11, 21) }, primes: true, clues: [], givens: [] })).toBeNull();
    expect(buildSieveScene({ id: 's5', shape: 'clue', source: { kind: 'range', lo: 41, hi: 49 }, primes: true, clues: [{ kind: 'remainder', d: 3, r: 2 }], givens: [] })).toBeNull();
  });

  it('a lesson whose key is not the scene\'s answer', () => {
    const beats: TeachBeat[] = [
      { say: 'We want the greatest three-digit number that 57 divides.', board: [{ op: 'write', id: 'q', text: 'Greatest 3-digit multiple of 57 = ?', label: true }] },
      { say: 'Jump close.', board: [{ op: 'write', id: 'a', text: '57 × 17 = 969' }] },
      { say: 'So it is 969.', board: [{ op: 'write', id: 'b', text: 'Answer: 969', tone: 'answer' }] },
    ];
    expect(stripFromLesson('t1', beats, '969')).not.toBeNull();
    expect(stripFromLesson('t1', beats, '912')).toBeNull();
    // Answered before any working: nothing to animate.
    expect(stripFromLesson('t1', [beats[0], beats[2], beats[1]], '969')).toBeNull();
  });

  it('a sieve lesson whose key is not the scene\'s answer', () => {
    const beats: TeachBeat[] = [
      { say: 'How many primes are there between 90 and 100?', board: [{ op: 'write', id: 'g', text: 'Primes between 90 and 100?', label: true }] },
      { say: 'Cross out the even ones.', board: [{ op: 'write', id: 'r', text: '91  92  93' }] },
      { say: 'Just one.', board: [{ op: 'write', id: 'a', text: '1 prime', tone: 'answer' }] },
    ];
    expect(sieveFromLesson('t2', beats, '1')).not.toBeNull();
    expect(sieveFromLesson('t2', beats, '2')).toBeNull();
  });
});

// ── Mutations: every truth rule bites ──────────────────────────────────────────

function frameWhere<S extends StripScene | SieveScene>(scene: S, test: (f: S['lines'][number]['frames'][number], line: DivLine, l: number) => boolean) {
  for (let l = 0; l < scene.lines.length; l++) {
    const line = scene.lines[l];
    for (const f of line.frames) if (test(f, line, l)) return { f, line, l };
  }
  throw new Error('no such frame');
}

/** Rewrite a row's token, keeping its text in step. */
function setToken(line: DivLine, i: number, text: string) {
  line.tokens![i].text = text;
  line.text = line.tokens!.map((t) => t.text).join(' ');
}

const BELOW = () => strip(STRIP_SHAPES[0][1]);
const BETWEEN = () => strip(STRIP_SHAPES[4][1]);
const SHORT = () => strip(STRIP_SHAPES[6][1]);
const COUNT = () => strip(STRIP_SHAPES[7][1]);
const BUT = () => strip(STRIP_SHAPES[8][1]);

const STRIP_MUTATIONS: Array<[string, () => StripScene, (s: StripScene) => void, string]> = [
  ['T1 the step is not the LCM', COUNT, (s) => { s.step = 24; }, 'the step is 24'],
  ['T1 a track runs past the meeting', COUNT, (s) => { s.tracks[0].count += 1; }, 'does not end where the counts meet'],
  ['T1 the meeting never lights up', COUNT, (s) => { frameWhere(s, (f) => !!f.meet).f.meet = undefined; }, 'does not light up exactly once'],
  ['T1 a smaller common multiple is skipped', COUNT, (s) => { s.step = 24; s.tracks[0].count = 6; s.tracks[1].count = 4; }, '12 is on every track before 24'],
  ['T2 a multiple off the times table', BELOW, (s) => { const p = s.points.find((x) => x.kind === 'mult')!; p.value += 1; }, 'is not 57 times its place'],
  ['T2 the given mark moved', BELOW, (s) => { s.points.find((x) => x.kind === 'bound')!.value = 998; }, 'the given mark is not the given number'],
  ['T2 a point past the limit left unmarked', BELOW, (s) => { frameWhere(s, (f) => (f.out ?? []).length > 0).f.out = undefined; }, 'is outside what is asked, but not marked'],
  ['T2 a hop of two steps', BELOW, (s) => { const h = s.hops[0]; const a = s.points.find((p) => p.id === h.from)!; const far = s.points.find((p) => p.kind === 'mult' && Math.abs((p.place ?? 0) - (a.place ?? 0)) === 2); if (!far) throw new Error('no far point'); h.to = far.id; }, 'is not one step'],
  ['T2 the "but not" marks left off', BUT, (s) => { frameWhere(s, (f) => (f.but ?? []).length > 0).f.but = undefined; }, 'the "but not" marks'],
  ['T2 the range marks moved', BETWEEN, (s) => { s.points.find((x) => x.id === 'lo')!.value = 41; }, 'the range marks are not the ends of the range'],
  ['T3 the answer changed', BELOW, (s) => { s.answer = 912; }, 'the answer is 969, not 912'],
  ['T3 the ringed row changed', BELOW, (s) => { const r = s.lines.find((l) => l.kind === 'result')!; setToken(r, r.tokens!.length - 1, '912'); }, 'the result row does not show 969'],
  ['T3 a range with two multiples inside', BETWEEN, (s) => { s.range!.hi = 80; }, 'multiples inside the range, not one'],
  ['T3 the remainders are not all one short', SHORT, (s) => { s.remainders![0] = 2; }, 'not each the same amount short'],
  ['T4 no check that nothing closer fits', BELOW, (s) => { for (const l of s.lines) if (l.kind === 'check') { l.kind = 'work'; for (const f of l.frames) f.tick = undefined; } }, 'no check that 969 is within one 57 of 999'],
  ['T4 a divisor left unchecked', BETWEEN, (s) => { const l = s.lines.find((x) => x.kind === 'check' && x.tokens![2].text === '5')!; l.kind = 'work'; for (const f of l.frames) f.tick = undefined; }, 'no check for 5'],
  ['W1 a row that is not true', BELOW, (s) => { const l = s.lines.find((x) => x.kind === 'work')!; setToken(l, l.tokens!.length - 1, String(Number(l.tokens![l.tokens!.length - 1].text) + 1)); }, 'not true'],
  ['W2 a number from the wrong place', BELOW, (s) => { const { f } = frameWhere(s, (fr) => Object.values(fr.from ?? {}).some((v) => v.some((x) => x.startsWith('pt:')))); const k = Object.keys(f.from!).find((x) => f.from![x].some((v) => v.startsWith('pt:')))!; f.from![k] = ['pt:b']; }, 'comes from pt:b'],
  ['W2 a number written from nothing', BELOW, (s) => { const { f } = frameWhere(s, (fr, line) => line.kind === 'work' && Object.keys(fr.from ?? {}).length > 0); const k = Object.keys(f.from!).find((x) => x !== 'v') ?? Object.keys(f.from!)[0]; delete f.from![k]; if (Object.keys(f.from!).length === 0) f.from = undefined; }, 'is written from nothing'],
  ['W3 a token never shown', BELOW, (s) => { const { f } = frameWhere(s, (fr, line) => line.kind === 'work' && (fr.show ?? []).length > 0); f.show = f.show!.slice(1); }, 'not every token is shown exactly once'],
  ['W3 a working row ringed', BELOW, (s) => { frameWhere(s, (fr, line) => line.kind === 'work').f.ringRow = true; }, 'rings a line that is not the answer'],
  ['W4 a word we never say', BELOW, (s) => { s.lines[1].frames[0].say = 'That is wrong.'; }, 'a forbidden word'],
  ['W4 a symbol in a spoken line', BELOW, (s) => { s.lines[1].frames[0].say = '57 × 10 is 570.'; }, 'a symbol in a spoken line'],
  ['W4 a prediction that is not the row', BELOW, (s) => { const { f } = frameWhere(s, (fr) => !!fr.ask && (fr.show ?? []).length > 0); f.ask!.choices[f.ask!.answer] = '1'; }, "the prediction's right choice"],
  ['W4 a turn at the meeting with the wrong answer', BETWEEN, (s) => { const { f } = frameWhere(s, (fr) => !!fr.meet && !!fr.ask); f.ask!.choices[f.ask!.answer] = '30'; }, "the meeting turn's right choice is not 15"],
  ['W4 three turns', BELOW, (s) => { for (const l of s.lines) for (const f of l.frames) if (!f.ask && (f.show ?? []).length > 0) { const v = l.tokens![l.tokens!.length - 1].text; f.ask = { prompt: 'What is it?', choices: [v, v + '0'], answer: 0, ifNot: 'Look again.' }; } }, 'more than two turns'],
];

describe('multiples strip: every truth rule bites', () => {
  for (const [name, make, mutate, msg] of STRIP_MUTATIONS) {
    it(name, () => {
      const base = make();
      expect(stripProblems(base)).toEqual([]);
      const s = clone(base);
      mutate(s);
      const problems = stripProblems(s);
      expect(problems.some((p) => p.includes(msg)), `${name}: ${JSON.stringify(problems)}`).toBe(true);
    });
  }
});

const S_RANGE = () => sieve(SIEVE_SHAPES[0][1]);
const S_OUT = () => sieve(SIEVE_SHAPES[4][1]);
const S_REV = () => sieve(SIEVE_SHAPES[6][1]);
const S_CLUE = () => sieve(SIEVE_SHAPES[7][1]);
const S_LIST = () => sieve(SIEVE_SHAPES[8][1]);
const S_DIV = () => sieve(SIEVE_SHAPES[9][1]);

const crossOf = (p: number) => (f: { cross?: { rule: { kind: string; p?: number } } }) => f.cross?.rule.kind === 'multiples' && f.cross.rule.p === p;

const SIEVE_MUTATIONS: Array<[string, () => SieveScene, (s: SieveScene) => void, string]> = [
  ['S1 a cell that is not in the range', S_RANGE, (s) => { s.cells[2].value += 1; }, 'not the numbers asked about'],
  ['S1 a reversed number reversed wrongly', S_REV, (s) => { s.cells.find((c) => c.grid === 1)!.value += 1; }, 'the reversed cells are not the ringed primes reversed'],
  ['S2 a multiple left standing', S_RANGE, (s) => { const { f } = frameWhere(s, (fr) => (fr.cross?.cells.length ?? 0) >= 2); f.cross!.cells.pop(); }, 'crosses'],
  ['S2 a prime crossed out', S_RANGE, (s) => { frameWhere(s, crossOf(3)).f.cross!.cells.push('c97'); }, 'not 93 99'],
  ['S2 a rule for a number that is not prime', S_RANGE, (s) => { frameWhere(s, crossOf(3)).f.cross!.rule = { kind: 'multiples', p: 9 }; }, '9 is not a prime'],
  ['S2 the clues out of order', S_LIST, (s) => { s.clues.reverse(); }, 'a clue that is not the next one given'],
  ['S3 ringed before the 7s are crossed', S_RANGE, (s) => { frameWhere(s, crossOf(7)).f.cross = { rule: { kind: 'multiples', p: 3 }, cells: [] }; }, 'rings before the multiples of 7 are crossed'],
  ['S3 a number ringed that is not prime', S_OUT, (s) => { frameWhere(s, (fr) => !!fr.keep).f.keep!.push('c27'); }, 'which is not prime'],
  ['S3 the clue ring leaves one out', S_CLUE, (s) => { const last = s.lines.filter((l) => l.frames.some((f) => f.keep)).pop()!; last.frames.find((f) => f.keep)!.keep = []; }, 'does not ring exactly what is left'],
  ['S4 a remainder that does not decide its cross', S_CLUE, (s) => { const { f } = frameWhere(s, (fr) => fr.cross?.rule.kind === 'remainder'); f.cross!.cells = f.cross!.cells.filter((id) => id !== 'c41'); }, 'the row for 41 does not decide its cross'],
  ['S4 a test row missing', S_DIV, (s) => { const l = s.lines.find((x) => x.group === 'ev')!; l.group = undefined; }, 'rows test 3 numbers'],
  ['S4 a row for 7 about a number it did not cross', S_RANGE, (s) => { const l = s.lines.find((x) => x.group === 'ev' && x.tokens![2].text === '7')!; l.frames[0].from = { n0: ['cell:c97'] }; }, 'a row for 7 that is not about a number it crossed'],
  ['S4 a division row that is not the division', S_DIV, (s) => { const l = s.lines.find((x) => x.group === 'ev' && x.tokens![2].text === '11')!; setToken(l, 4, '182'); setToken(l, 6, '21'); }, 'is not its division'],
  ['S5 the answer changed', S_RANGE, (s) => { s.answer = 2; }, 'the answer is 1, not 2'],
  ['S5 the ringed row changed', S_DIV, (s) => { const r = s.lines.find((l) => l.kind === 'result')!; setToken(r, r.tokens!.length - 1, '3'); }, 'the result row does not show 2'],
  ['S5 a turn whose answer is not crossed now', S_RANGE, (s) => { const { f } = frameWhere(s, (fr) => !!fr.ask && !!fr.cross); f.ask!.choices[f.ask!.answer] = '97'; }, 'is not crossed by this move'],
  ['S5 a turn offering a number already crossed', S_RANGE, (s) => { const { f } = frameWhere(s, (fr) => !!fr.ask && !!fr.cross); const k = f.ask!.answer === 0 ? 1 : 0; f.ask!.choices[k] = '92'; }, 'is not left standing'],
  ['W2 a cell copied that is not there', S_CLUE, (s) => { const l = s.lines.find((x) => x.group === 'ev' && x.tokens![0].text === '41')!; l.frames[0].from = { ...l.frames[0].from, n0: ['cell:c43'] }; }, 'comes from cell:c43, which is 43'],
  ['W4 a word we never say', S_RANGE, (s) => { s.lines[0].frames[0].say = 'An error.'; }, 'a forbidden word'],
];

describe('sieve: every truth rule bites', () => {
  for (const [name, make, mutate, msg] of SIEVE_MUTATIONS) {
    it(name, () => {
      const base = make();
      expect(sieveProblems(base)).toEqual([]);
      const s = clone(base);
      mutate(s);
      const problems = sieveProblems(s);
      expect(problems.some((p) => p.includes(msg)), `${name}: ${JSON.stringify(problems)}`).toBe(true);
    });
  }
});

// ── The bank: exactly these lessons are newly served ───────────────────────────

interface BankRow {
  id: string;
  node?: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

interface Served {
  id: string;
  row: BankRow;
  beats: TeachBeat[];
  living: NonNullable<ReturnType<typeof livingLessonFor>>;
}

function servedNow(): Served[] {
  const out: Served[] = [];
  for (const topic of getTopicsForGrade(5)) {
    const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`);
    if (!existsSync(file)) continue;
    for (const row of JSON.parse(readFileSync(file, 'utf8')) as BankRow[]) {
      const lesson = teachFor(row.id);
      if (!lesson) continue;
      const living = livingLessonFor(row.node ?? topic.id, row.id, lesson.beats, keyedText(row));
      if (!living || living.scene.board !== 'factors') continue;
      const goal = (living.scene as unknown as { goal: string }).goal;
      if (goal === 'strip' || goal === 'sieve') out.push({ id: row.id, row, beats: lesson.beats, living });
    }
  }
  return out;
}

/**
 * Each newly served question, with its answer worked out from the question text alone: our own
 * reading of the words and brute force over the whole numbers.
 */
const NEWLY_SERVED: Record<string, (q: string) => number> = {
  EXT_G5_WS_B3_016: (q) => { const [k] = iNums(q.match(/divisible by (\d+)/)![0]); expect(q).toMatch(/greatest three-digit/); return Math.max(...iRange(100, 999).filter((n) => n % k === 0)); },
  EXT_G5_WS_B3_017: (q) => { const [k] = iNums(q.match(/divisible by (\d+)/)![0]); expect(q).toMatch(/smallest four-digit/); return Math.min(...iRange(1000, 9999).filter((n) => n % k === 0)); },
  EXT_G5_WS_B4_013: (q) => { const [b, k] = iNums(q); return iRange(0, k).find((x) => (b + x) % k === 0)!; },
  'AIGEN_grade5_3aed085e-2457-485c-b7be-4937c98b5cd5': (q) => { const m = q.match(/divisible by both (\d+) and (\d+)[\s\S]*?between (\d+) and (\d+)/)!; const [a, b, lo, hi] = m.slice(1).map(Number); return iDigitSum(Math.max(...iRange(lo + 1, hi - 1).filter((n) => n % a === 0 && n % b === 0))); },
  'AIGEN_grade5_1bac6564-782c-49c3-a343-aaebe55372db': (q) => { const ds = Array.from(q.matchAll(/groups of (\d+), (?:he )?(?:again )?has 0 left/g)).map((m) => Number(m[1])); const [lo, hi] = iNums(q.match(/between (\d+) and (\d+)/)![0]); expect(ds).toHaveLength(2); return iRange(lo + 1, hi - 1).filter((n) => iAll(n, ds))[0]; },
  'AIGEN_grade5_a157f53d-ee23-4909-9dc2-1e56c48673c5': (q) => { const ds = iNums(q.match(/groups of (\d+), (\d+), or (\d+)/)![0]); const lo = iNums(q.match(/more than (\d+)/)![0])[0]; const hi = iNums(q.match(/fewer than (\d+)/)![0])[0]; return iRange(lo + 1, hi - 1).filter((n) => iAll(n, ds))[0]; },
  G5A_DIVISIBILITY_007: (q) => { const pairs = Array.from(q.matchAll(/remainder of (\d+) when divided by (\d+)/g)).map((m) => [Number(m[1]), Number(m[2])]); expect(pairs).toHaveLength(3); return iRange(1, 10000).find((n) => pairs.every(([r, d]) => n % d === r))!; },
  G5A_DIVISIBILITY_016: (q) => { const [lo, hi] = iNums(q.match(/from (\d+) to (\d+)/)![0]); const ds = iNums(q.match(/both (\d+) and (\d+)/)![0]); return iRange(lo, hi).filter((n) => iAll(n, ds)).length; },
  G5A_DIVISIBILITY_015: (q) => { const [lo, hi] = iNums(q.match(/between (\d+) and (\d+)/)![0]); const [a, b] = iNums(q.match(/by (\d+) but NOT by (\d+)/)![0]); return iRange(lo + 1, hi - 1).filter((n) => n % a === 0 && n % b !== 0).length; },
  EXT_G5_FP_2016_016: (q) => { const hi = iNums(q.match(/below (\d+)/)![0])[0]; const ds = iNums(q.match(/both (\d+) and (\d+)/)![0]); return iRange(1, hi - 1).filter((n) => iAll(n, ds)).length; },
  EXT_G5_FP_2017_013: (q) => { const d = WORDS[q.match(/(\w+)-digit/)![1]]; const ds = iNums(q.match(/by ([\d, and]+)\?/)![1]); return iRange(10 ** (d - 1), 10 ** d - 1).filter((n) => iAll(n, ds)).length; },
  EXT_G5_FP_2024_013: (q) => { const hi = iNums(q.match(/less than (\d+)/)![0])[0]; const ds = iNums(q.match(/by (\d+) and (\d+)/)![0]); return iRange(1, hi - 1).filter((n) => iAll(n, ds)).length; },
  EXT_G5_FP_2025_009: (q) => { const d = WORDS[q.match(/(\w+)-digit/)![1]]; const ds = iNums(q.match(/by ([\d, and]+)\?/)![1]); return iRange(10 ** (d - 1), 10 ** d - 1).filter((n) => iAll(n, ds)).length; },
  IPMTB_grade5_ch01_q035: (q) => { const [a, b] = iNums(q); return iRange(a + 1, b - 1).filter(iPrime).length; },
  IPMTB_grade5_ch01_q036: (q) => { const [a, b] = iNums(q); return iRange(a + 1, b - 1).filter(iPrime).length; },
  IPMTB_grade5_ch01_q037: (q) => { const [a, b] = iNums(q); expect(q).toMatch(/odd prime/); return iRange(a + 1, b - 1).filter((n) => iPrime(n) && n % 2 === 1).length; },
  IPMTB_grade5_ch01_q038: (q) => { const [a, b] = iNums(q); expect(q).toMatch(/even prime/); return iRange(a + 1, b - 1).filter((n) => iPrime(n) && n % 2 === 0).length; },
  IPMTB_grade5_ch03_q032: (q) => { const ns = iNums(q.split('group')[1]); const out = ns.filter((n) => !iPrime(n)); expect(out).toHaveLength(1); return out[0]; },
  EXT_G5_WS_B4_021: (q) => { expect(q).toMatch(/two-digit prime/); return iRange(10, 99).filter((n) => iPrime(n) && iPrime(Math.floor(n / 10)) && iPrime(n % 10)).length; },
  G5A_DIVISIBILITY_014: (q) => { const [a, b] = iNums(q); return iRange(a + 1, b - 1).filter((n) => iPrime(n) && iPrime(iReverse(n))).length; },
  'AIGEN_grade5_eca45cd9-40e1-4b75-98c6-0f929c169ad0': (q) => { const [lo, hi] = [iNums(q.match(/greater than (\d+)/)![0])[0], iNums(q.match(/less than (\d+)/)![0])[0]]; const f = iNums(q.match(/her (\d+) friends/)![0])[0]; const r = iNums(q.match(/has (\d+) coin left over/)![0])[0]; const fit = iRange(lo + 1, hi - 1).filter((n) => iPrime(n) && n % f === r); expect(fit).toHaveLength(1); return fit[0]; },
  'AIGEN_grade5_382913bb-709d-424f-b9c1-e4ea45a9cf42': (q) => { const clues = Array.from(q.matchAll(/groups of (\d+), there(?:['’]s| are) (\d+|no)(?: coins?)? left over/g)).map((m) => [Number(m[1]), m[2] === 'no' ? 0 : Number(m[2])]); expect(clues).toHaveLength(3); const hi = iNums(q.match(/fewer than (\d+)/)![0])[0]; const fit = iRange(1, hi - 1).filter((n) => clues.every(([d, r]) => n % d === r)); expect(fit).toHaveLength(1); return fit[0]; },
  'AIGEN_grade5_5555e2f5-13bc-427e-8342-f376e3c717f6': (q) => { const n = iNums(q.match(/box of (\d+)/)![0])[0]; const ds = iNums(q.match(/row sizes of ([\d, and]+)\./)![1]); return ds.filter((d) => n % d === 0).length; },
  'AIGEN_grade5_adc40db0-b11c-4d90-a8e8-c4fc49d77d32': (q) => { const n = iNums(q.match(/has (\d+) chocolates/)![0])[0]; return n; },
  // Mixed round three (design/living-maths/boards/mixed-round3.md): the remainder of a sum, and
  // the numbers with exactly three factors. Both read here by brute force, apart from the board.
  G5A_DIVISIBILITY_008: (q) => { const [[d, r1], [d2, r2]] = Array.from(q.matchAll(/divided by (\d+), the remainder is (\d+)/g)).map((m) => [Number(m[1]), Number(m[2])]); expect(d2).toBe(d); const seen = new Set<number>(); for (const a of iRange(1, 200)) for (const b of iRange(1, 200)) if (a % d === r1 && b % d === r2) seen.add((a + b) % d); expect(seen.size).toBe(1); return Array.from(seen)[0]; },
  G5A_DIVISIBILITY_003: (q) => { const [lo, hi] = iNums(q.match(/from (\d+) to (\d+)/)![0]); expect(q).toMatch(/exactly three factors/); return iRange(lo, hi).filter((n) => iRange(1, n).filter((d) => n % d === 0).length === 3).length; },
};

const SERVED = servedNow();

describe('strip and sieve: every bank lesson they serve', () => {
  it('serves exactly the newly served lessons', () => {
    // eslint-disable-next-line no-console
    console.log('strip and sieve serve', SERVED.length, JSON.stringify(SERVED.map((s) => s.id)));
    expect(SERVED.map((s) => s.id).sort()).toEqual(Object.keys(NEWLY_SERVED).sort());
  });

  for (const s of SERVED) {
    const scene = s.living.scene as unknown as StripScene | SieveScene;
    it(`${s.id}: ${scene.goal} ${scene.shape}`, () => {
      expect(factorLogic.problems(scene as never)).toEqual([]);
      expect(scene.goal === 'strip' ? stripProblems(scene as StripScene) : sieveProblems(scene as SieveScene)).toEqual([]);
      expect(s.living.intro).toEqual(s.beats.slice(0, s.living.intro.length));
      expect(s.living.after).toEqual([]);
      const plan = livingPlan(s.living);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }

  it('the independent check agrees with every newly served scene and its key', () => {
    for (const s of SERVED) {
      const scene = s.living.scene as unknown as StripScene | SieveScene;
      const where = s.id;
      const keyed = iNums(keyedText(s.row));
      expect(keyed, `${where}: one keyed number`).toHaveLength(1);
      let mine: number;
      try {
        mine = NEWLY_SERVED[s.id](s.row.questionText);
      } catch (e) {
        throw new Error(`${where}: could not read the question: ${String(e)}`);
      }
      // "Which CANNOT be the number of friends": test each option ourselves.
      if (s.id.startsWith('AIGEN_grade5_adc40db0')) {
        const opts = s.row.options.map((o) => iNums(o.text)[0]);
        const no = opts.filter((d) => mine % d !== 0);
        expect(no, where).toHaveLength(1);
        mine = no[0];
      }
      expect(scene.answer, `${where}: scene answer`).toBe(mine);
      expect(keyed[0], `${where}: keyed answer`).toBe(mine);
      // Every row written on the board is true arithmetic (our own reading of the text).
      for (const line of scene.lines) {
        if (!line.text || !/=/.test(line.text) || /[A-Za-z]/.test(line.text)) continue;
        const sides = line.text.split(' = ').map(iEval);
        expect(sides.every((x) => x === sides[0]), `${where}: ${line.text}`).toBe(true);
      }
      // The answer row shows the answer.
      const res = scene.lines.find((l) => l.kind === 'result')!;
      expect(iNums(res.text!).pop(), `${where}: ${res.text}`).toBe(mine);
    }
  });
});

/** Our own evaluator for "a × b + c − d" (× and ÷ first), whole numbers. */
function iEval(expr: string): number {
  const terms = expr.split(/ ([+−]) /);
  let total = 0;
  let sign = 1;
  for (const t of terms) {
    if (t === '+') { sign = 1; continue; }
    if (t === '−') { sign = -1; continue; }
    const parts = t.split(' ');
    let v = Number(parts[0]);
    for (let i = 1; i < parts.length; i += 2) v = parts[i] === '×' ? v * Number(parts[i + 1]) : v / Number(parts[i + 1]);
    total += sign * v;
  }
  return total;
}

// ── Layout: fits a phone, nothing overlaps ─────────────────────────────────────

describe('strip and sieve: layout', () => {
  it('every number a child reads is at least 20 board units', () => {
    for (const f of [CELL_FONT, CHIP_FONT, MEET_FONT, ROW_FONT, TRACK_FONT, VALUE_FONT]) expect(f).toBeGreaterThanOrEqual(20);
  });

  const scenes: Array<[string, StripScene | SieveScene]> = [
    ...SERVED.map((s) => [s.id, s.living.scene as unknown as StripScene | SieveScene] as [string, StripScene | SieveScene]),
    ...STRIP_SHAPES.map(([n, i]) => [n, strip(i)] as [string, StripScene]),
    ...SIEVE_SHAPES.map(([n, i]) => [n, sieve(i)] as [string, SieveScene]),
  ];
  for (const [name, scene] of scenes) {
    it(`${name}: rows, picture and camera fit`, () => {
      const lay = divLayout(scene);
      expect(lay.fit).toBeLessThanOrEqual(DIV_FIT_MAX);
      // Rows: each fits the board; two sharing a line keep apart; rows sit under the picture, one line each.
      const ys = new Map<number, number[]>();
      scene.lines.forEach((line, l) => {
        if (!line.tokens) return;
        const w = divRowWidth(line);
        expect(w, `${name} line ${l}: ${line.text}`).toBeLessThanOrEqual(LINE_MAX);
        const y = lay.rows[l];
        expect(y - 18).toBeGreaterThanOrEqual(lay.picBottom);
        ys.set(y, [...(ys.get(y) ?? []), l]);
        const x = lay.rowX[l];
        expect(x - w / 2, `${name} line ${l} left`).toBeGreaterThanOrEqual(0);
        expect(x + w / 2, `${name} line ${l} right`).toBeLessThanOrEqual(DIV_W);
      });
      for (const ls of Array.from(ys.values())) {
        expect(ls.length).toBeLessThanOrEqual(2);
        if (ls.length === 2) {
          const [a, b] = ls;
          expect(lay.rowX[a] + divRowWidth(scene.lines[a]) / 2 + 8, `${name}: lines ${a} and ${b}`).toBeLessThanOrEqual(lay.rowX[b] - divRowWidth(scene.lines[b]) / 2);
        }
      }
      // Each picture part a move works on fits the camera, with the row under it or alone.
      for (const f of Object.values(lay.focus)) expect(f.bottom - f.top).toBeLessThanOrEqual(DIV_FIT_MAX);

      if (scene.goal === 'strip') {
        const s = lay.strip!;
        if (s.tracks) {
          s.tracks.rows.forEach((row) => {
            const labelled = row.dots.filter((d) => d.label);
            for (let i = 1; i < labelled.length; i++) {
              const a = labelled[i - 1];
              const b = labelled[i];
              expect(b.x - a.x, `${name}: dot labels ${a.value} and ${b.value}`).toBeGreaterThanOrEqual((numWidth(String(a.value), TRACK_FONT) + numWidth(String(b.value), TRACK_FONT)) / 2 + 2);
            }
            for (const d of row.dots) expect(d.x).toBeLessThanOrEqual(DIV_W - 4);
          });
          expect(s.tracks.meetX + numWidth(String(scene.step), MEET_FONT) / 2).toBeLessThanOrEqual(DIV_W);
        }
        if (s.line) {
          // Values and place chips of neighbouring points never touch; nothing leaves the board.
          for (const seg of [0, 1]) {
            const pts = scene.points.filter((p) => p.seg === seg && p.kind === 'mult').sort((a, b) => s.points[a.id] - s.points[b.id]);
            for (let i = 1; i < pts.length; i++) {
              const a = pts[i - 1];
              const b = pts[i];
              const gap = s.points[b.id] - s.points[a.id];
              expect(gap, `${name}: values ${a.value} and ${b.value}`).toBeGreaterThanOrEqual((numWidth(String(a.value), VALUE_FONT) + numWidth(String(b.value), VALUE_FONT)) / 2 + 2);
              expect(gap, `${name}: chips ×${a.place} and ×${b.place}`).toBeGreaterThanOrEqual((numWidth('×' + a.place, CHIP_FONT) + numWidth('×' + b.place, CHIP_FONT)) / 2 + 10);
            }
            const bounds = scene.points.filter((p) => p.seg === seg && p.kind === 'bound').sort((a, b) => s.points[a.id] - s.points[b.id]);
            for (let i = 1; i < bounds.length; i++) {
              expect(s.points[bounds[i].id] - s.points[bounds[i - 1].id]).toBeGreaterThanOrEqual((numWidth(String(bounds[i].value), VALUE_FONT) + numWidth(String(bounds[i - 1].value), VALUE_FONT)) / 2 + 2);
            }
          }
          for (const p of scene.points) {
            const w = numWidth(p.kind === 'mult' ? String(p.value) : String(p.value), VALUE_FONT);
            expect(s.points[p.id] - w / 2, `${name}: ${p.value} left`).toBeGreaterThanOrEqual(0);
            expect(s.points[p.id] + w / 2, `${name}: ${p.value} right`).toBeLessThanOrEqual(DIV_W);
          }
          for (const h of scene.hops) {
            const x = s.hops[h.id];
            expect(Math.abs(x.x2 - x.x1), `${name}: hop label ${scene.step}`).toBeGreaterThanOrEqual(numWidth(String(scene.step), CHIP_FONT) + 4);
          }
        }
      } else {
        const g = lay.sieve!;
        for (const c of scene.cells) {
          const grid = g.grids[c.grid];
          expect(numWidth(String(c.value), CELL_FONT), `${name}: cell ${c.value}`).toBeLessThanOrEqual(grid.cellW - 3);
          const p = g.cells[c.id];
          expect(p.x - grid.cellW / 2).toBeGreaterThanOrEqual(0);
          expect(p.x + grid.cellW / 2).toBeLessThanOrEqual(DIV_W);
        }
        for (let i = 1; i < g.grids.length; i++) expect(g.grids[i].top).toBeGreaterThanOrEqual(g.grids[i - 1].bottom + 8);
      }
    });
  }
});
