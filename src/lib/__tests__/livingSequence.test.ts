import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { BOARDS, livingLessonFor } from '@/lib/living/registry';
import { buildSequenceScene, whyNotSequence, type SequenceInput } from '@/lib/living/sequence/build';
import { sequenceProblems } from '@/lib/living/sequence/checks';
import { findRun, keyedTerms, SEQUENCE_NODES, sequenceFromLesson, whyNotSequenceLesson } from '@/lib/living/sequence/fromLesson';
import { sequenceBoardAt } from '@/lib/living/sequence/state';
import { q as rq } from '@/lib/living/build/rational';
import type { SequenceScene } from '@/lib/living/sequence/types';
import { sequenceLayout } from '@/lib/living/sequence/layout';

/**
 * The sequence strip (design/living-maths/boards/sequence-strip.md). Every Grade 5
 * gr5_sequences question with a lesson is tried; each scene served must pass every truth
 * rule, end on the keyed answer (or hand back to the lesson's own ending), and agree with
 * an answer worked out here a third way: term by term with this file's own fractions,
 * never with the generator's or the checker's code.
 */

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

interface BankQuestion {
  id: string;
  source?: string;
  node?: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function bank(file: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', file), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
}

const clone = (s: SequenceScene): SequenceScene => JSON.parse(JSON.stringify(s)) as SequenceScene;

// ── This file's own fractions (the independent route) ────────────────────────

interface F { n: number; d: number }
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
function f(n: number, d = 1): F {
  if (d === 0) throw new Error('zero denominator');
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g, d: (s * d) / g };
}
const fadd = (a: F, b: F) => f(a.n * b.d + b.n * a.d, a.d * b.d);
const fsub = (a: F, b: F) => f(a.n * b.d - b.n * a.d, a.d * b.d);
const fmul = (a: F, b: F) => f(a.n * b.n, a.d * b.d);
const fdiv = (a: F, b: F) => f(a.n * b.d, a.d * b.n);
const feq = (a: F, b: F) => a.n === b.n && a.d === b.d;
function fparse(t: string): F {
  const s = t.replace(/₹/g, '').trim();
  let m = /^(\d+)\/(\d+)$/.exec(s);
  if (m) return f(Number(m[1]), Number(m[2]));
  m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new Error('not a term: ' + t);
  const places = m[2]?.length ?? 0;
  return f(Number(m[1] + (m[2] ?? '')), 10 ** places);
}

type Rule = { kind: 'add'; d: F } | { kind: 'mul'; r: F } | { kind: 'grow'; j: F; s: F };

/** The rule, by brute force over the printed terms (place → value). */
function ruleOf(terms: Array<[number, F]>): { rule: Rule; first: F } | null {
  const t = [...terms].sort((a, b) => a[0] - b[0]);
  const fitsAll = (gen: (p: number) => F) => t.every(([p, v]) => feq(gen(p), v));
  const walk = (first: F, step: (v: F, p: number) => F) => (p: number) => {
    let v = first;
    for (let k = 1; k < p; k++) v = step(v, k);
    return v;
  };
  // add: the jump from the first two printed terms, spread over the places between.
  const d = fdiv(fsub(t[1][1], t[0][1]), f(t[1][0] - t[0][0]));
  let first = t[0][1];
  for (let p = t[0][0]; p > 1; p--) first = fsub(first, d);
  if (d.n !== 0 && fitsAll(walk(first, (v) => fadd(v, d)))) return { rule: { kind: 'add', d }, first };
  // multiply: two printed neighbours.
  const k = t.findIndex((x, i) => i > 0 && x[0] === t[i - 1][0] + 1);
  if (k > 0 && t[k - 1][1].n !== 0) {
    const r = fdiv(t[k][1], t[k - 1][1]);
    let a = t[0][1];
    for (let p = t[0][0]; p > 1; p--) a = fdiv(a, r);
    if (fitsAll(walk(a, (v) => fmul(v, r)))) return { rule: { kind: 'mul', r }, first: a };
  }
  // growing: the first three jumps from the 1st place.
  if (t.length >= 4 && t.slice(0, 4).every((x, i) => x[0] === i + 1)) {
    const j = fsub(t[1][1], t[0][1]);
    const s = fsub(fsub(t[2][1], t[1][1]), j);
    let jump = j;
    const gen = walk(t[0][1], (v) => {
      const next = fadd(v, jump);
      jump = fadd(jump, s);
      return next;
    });
    jump = j;
    const ok = t.every(([p, v]) => {
      jump = j;
      return feq(gen(p), v);
    });
    if (ok) return { rule: { kind: 'grow', j, s }, first: t[0][1] };
  }
  return null;
}

function termAt(found: { rule: Rule; first: F }, p: number): F {
  let v = found.first;
  let jump = found.rule.kind === 'grow' ? found.rule.j : f(0);
  for (let k = 1; k < p; k++) {
    if (found.rule.kind === 'add') v = fadd(v, found.rule.d);
    else if (found.rule.kind === 'mul') v = fmul(v, found.rule.r);
    else {
      v = fadd(v, jump);
      jump = fadd(jump, found.rule.s);
    }
  }
  return v;
}

const posOf = (boxId: string) => Number(boxId.replace(/^b/, ''));

/** The scene's answer, worked out again a third way (term by term, every term added one by one). */
function independent(scene: SequenceScene, words: string): F[] {
  const printed: Array<[number, F]> = scene.given.map((g) => [g.pos, fparse(g.text)]);
  if (scene.mode === 'middle') {
    const avg = scene.stated?.average;
    if (!avg || !scene.count) throw new Error('middle without an average');
    // Consecutive odd or even numbers go up in twos; the question's own words say which.
    const s = /\b(odd|even)\b/i.test(words) ? 2 : 1;
    const half = (scene.count - 1) / 2;
    const smallest = fsub(f(avg.n, avg.d), f(half * s));
    const list = Array.from({ length: scene.count }, (_, i) => fadd(smallest, f(i * s)));
    // The list really is consecutive and averages to the stated average.
    const total = list.reduce(fadd, f(0));
    expect(feq(fdiv(total, f(scene.count)), f(avg.n, avg.d))).toBe(true);
    return [scene.pick === 'smallest' ? list[0] : list[list.length - 1]];
  }
  if (scene.mode === 'sum') {
    const n = scene.count ?? 0;
    let terms: F[];
    if (scene.firstN) {
      terms = Array.from({ length: n }, (_, i) => (scene.firstN === 'natural' ? f(i + 1) : scene.firstN === 'even' ? f(2 * (i + 1)) : f(2 * i + 1)));
    } else if (scene.stated?.jump) {
      const d = f(scene.stated.jump.n, scene.stated.jump.d);
      terms = Array.from({ length: n }, (_, i) => fadd(printed[0][1], fmul(f(i), d)));
    } else {
      const found = ruleOf(printed);
      if (!found || found.rule.kind !== 'add') throw new Error('a sum needs an add rule');
      terms = Array.from({ length: n }, (_, i) => termAt(found, i + 1));
      // A sum given by its last term must reach it.
      const last = printed[printed.length - 1];
      expect(feq(termAt(found, last[0]), last[1])).toBe(true);
    }
    return [terms.reduce(fadd, f(0))];
  }
  if (scene.mode === 'odd') {
    // The one place whose removal leaves every other printed term on one add or multiply rule.
    const hits = printed.filter((_, i) => {
      const rest = printed.filter((__, k) => k !== i);
      const found = ruleOf(rest);
      return found && found.rule.kind !== 'grow' && !feq(termAt(found, printed[i][0]), printed[i][1]);
    });
    expect(hits.length).toBe(1);
    return [hits[0][1]];
  }
  const found = ruleOf(printed);
  if (!found) throw new Error('no rule');
  return scene.goal.boxes.map((b) => termAt(found, posOf(b)));
}

// ── Every question in the chapter ─────────────────────────────────────────────

/** Questions with a lesson, and the scenes made, per shape. */
const TALLY = { lessons: 0, made: 0, handBacks: 0 };
const SHAPES: Record<string, number> = {};
const REFUSED: Record<string, string> = {};
const SERVED: Record<string, SequenceScene> = {};

const QUESTIONS = bank('grade5/gr5_sequences.json');

/** The shape a served scene shows (design 2.1, S1–S8). */
function shapeOf(scene: SequenceScene): string {
  if (scene.mode === 'fill') return scene.rule.kind === 'multiply' ? 'S2 multiply' : 'S1 add';
  if (scene.mode === 'growing') return 'S3 growing';
  if (scene.mode === 'far') return 'S4 far';
  if (scene.mode === 'sum') return scene.firstN ? 'S6 first n' : 'S5 sum';
  if (scene.mode === 'odd') return 'S7 odd one out';
  return 'S8 middle out';
}

describe('Grade 5 gr5_sequences: every question with a lesson', () => {
  for (const q of QUESTIONS) {
    const lesson = LESSONS[q.id];
    if (!lesson) continue;
    TALLY.lessons++;
    const living = sequenceFromLesson(q.id, lesson.beats, correctText(q));
    if (!living) {
      REFUSED[q.id] = whyNotSequenceLesson(q.id, lesson.beats, correctText(q)) ?? '?';
      continue;
    }
    TALLY.made++;
    SERVED[q.id] = living.scene;
    SHAPES[shapeOf(living.scene)] = (SHAPES[shapeOf(living.scene)] ?? 0) + 1;
    if (living.after.length > 0) TALLY.handBacks++;
    it(q.id + ': ' + living.scene.title, () => {
      const scene = living.scene;
      expect(sequenceProblems(scene)).toEqual([]);
      expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
      // Worked out a third way, here.
      const mine = independent(scene, q.questionText);
      expect(mine.length).toBe(scene.expect.values.length);
      mine.forEach((v, i) => expect(feq(v, f(scene.expect.values[i].n, scene.expect.values[i].d)), `${q.id} answer ${i}`).toBe(true));
      if (living.after.length === 0) {
        // The scene ends on the keyed answer, printed exactly as the key prints it.
        expect(keyedTerms(correctText(q))).toEqual(scene.expect.printed);
        const keyed = (keyedTerms(correctText(q)) ?? []).map(fparse);
        keyed.forEach((v, i) => expect(feq(v, mine[i])).toBe(true));
      } else {
        // The lesson's own ending takes over, with its whole board under it.
        expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
        const plan = livingPlan(living);
        expect(opsOf(plan.beats)).toEqual(opsOf(lesson.beats));
      }
      // Every printed term is in the question itself (not only in the lesson).
      if (!scene.firstN && scene.mode !== 'middle' && findRun(q.questionText)) {
        const text = q.questionText.replace(/(\d),(\d{3})\b/g, '$1$2');
        for (const g of scene.given) expect(text, `${q.id}: ${g.text}`).toContain(g.text);
      }
      const plan = livingPlan(living);
      for (const line of livingSpokenLines(plan)) {
        expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        expect(line).not.toMatch(/^[a-z]/);
      }
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
      // The board ends with every box known, every arc drawn and the answer marked.
      const cursors = cursorsOf(scene);
      expect(cursors.length).toBeLessThan(40);
      const end = sequenceBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.boxes.size).toBe(scene.boxes.length);
      expect(end.arcs.size).toBe(scene.arcs.length);
      expect(end.ticks.size + end.ringBoxes.size + end.ringRows.size).toBeGreaterThan(0);
      // The registry serves it too.
      const viaRegistry = livingLessonFor('gr5_sequences', q.id, lesson.beats, correctText(q));
      expect(viaRegistry?.scene.board).toBe('sequence');
    });
  }
});

describe('sequence strip coverage', () => {
  it('serves every shape the design serves, and refuses the rest for a stated reason', () => {
    // eslint-disable-next-line no-console
    console.log('sequence strip coverage', JSON.stringify({ ...TALLY, shapes: SHAPES }));
    // 114 and 81 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    // 101 until 3 Jan 2027: the Easy round added 12 (G5D_SEQUENCES_*, scripts/authoring/build_g5_easy.py); 3 served.
    expect(TALLY.lessons).toBe(113);
    expect(TALLY.made).toBeGreaterThanOrEqual(68);
    expect(TALLY.handBacks).toBeLessThanOrEqual(7);
    // A floor per shape (design 2.1): never raised by loosening a check.
    const FLOOR: Record<string, number> = {
      // S1 add 15, S2 multiply 12, S6 first n 15 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
      'S1 add': 8, 'S2 multiply': 7, 'S3 growing': 5, 'S4 far': 12, 'S5 sum': 16, 'S6 first n': 14, 'S7 odd one out': 4, 'S8 middle out': 2,
    };
    for (const [shape, floor] of Object.entries(FLOOR)) expect(SHAPES[shape] ?? 0, shape).toBeGreaterThanOrEqual(floor);
  });

  it('refuses the shapes the strip must not show, each for its reason', () => {
    const expected: Record<string, RegExp> = {
      // Primes, or jumps that are primes (and Roman numerals of primes).
      EXT_G5_FP_2019_040: /no single rule/, EXT_G5_FP_2021_025: /no single rule/, EXT_G5_FP_2023_026: /no single rule/,
      EXT_G5_FP_2023_038: /no goal|no single rule|cannot hold/, EXT_G5_WS_B4_017: /no sequence line|no single rule/,
      // Cycles, units digits, "n written n times".
      G5A_SEQUENCES_003: /no single rule/, G5A_SEQUENCES_006: /reasoning|no single rule/, G5A_SEQUENCES_007: /no single rule/,
      EXT_G5_FP_2017_036: /reasoning/,
      // Digit and letter patterns.
      IPMTB_grade5_ch03_q002: /no single rule/, IPMTB_grade5_ch03_q022: /no single rule/, IPMTB_grade5_ch03_q026: /no single rule/,
      IPMTB_grade5_ch03_q030: /cannot hold/,
      // Reasoning, not a strip.
      EXT_G5_FP_2020_028: /reasoning/, G5A_SEQUENCES_004: /reasoning/, G5A_SEQUENCES_005: /no sequence line/, EXT_G5_WS_B2_006: /no sequence line/,
      // Squares and cubes (the lesson teaches what is being squared, not a jumps row).
      IPMTB_grade5_ch03_q024: /no single rule/, IPMTB_grade5_ch03_q029: /no single rule/, IPMTB_grade5_ch03_q039: /no single rule/,
      // Fractions with two rules, or a key the rule cannot print (8/4).
      IPMTB_grade5_ch03_q016: /no single rule/, IPMTB_grade5_ch03_q037: /no single rule/, IPMTB_grade5_ch03_q045: /no single rule/,
      // "None of these".
      EXT_G5_FP_2022_002: /None of these/, EXT_G5_FP_2024_016: /None of these/, IPMTB_grade5_ch03_q012: /None of these/,
      // Two strands woven together; Fibonacci.
      EXT_G5_FP_2016_030: /no single rule/, G5A_SEQUENCES_002: /no single rule/, G5A_SEQUENCES_001: /no single rule/,
      // Stories the strip cannot hold.
      'AIGEN_grade5_325bc4eb-3bda-417d-9f07-fd3ffd99600e': /reasoning/, 'AIGEN_grade5_42597968-a471-4599-a528-9b9cf50653bb': /no sequence line/,
      // Lead's ruling 3: the key prints 0 as "00".
      IPMTB_grade5_ch03_q031: /prints our answer differently/,
      // Lead's ruling 2: three-term doubling whose key is a total (a price), not the boxes.
      'AIGEN_grade5_c5bfda2b-73f7-4fbe-8216-f7cfa6212a05': /./,
      // The Easy round (3 Jan 2027, scripts/authoring/g5d_sequences.py): lessons whose board is not written in the
      // lines the strip reads (a story's term or position, a sum in words, gaps that grow without a jumps row).
      // Each plays its own lesson; serving them would mean rewriting the lessons, never loosening the strip.
      G5D_SEQUENCES_002: /no goal the strip knows/, G5D_SEQUENCES_003: /no sequence line/, G5D_SEQUENCES_004: /no sequence line/,
      G5D_SEQUENCES_007: /no single rule/, G5D_SEQUENCES_008: /no single rule/,
      G5D_SEQUENCES_009: /no sequence line/, G5D_SEQUENCES_010: /no sequence line/, G5D_SEQUENCES_011: /no sequence line/,
      G5D_SEQUENCES_012: /no sequence line/,
    };
    expect(Object.keys(REFUSED).sort()).toEqual(Object.keys(expected).sort());
    for (const [id, why] of Object.entries(expected)) expect(REFUSED[id], id).toMatch(why);
  });

  it('serves the design\'s gallery questions', () => {
    const logic = BOARDS.find((b) => b.board === 'sequence');
    expect(logic).toBeDefined();
    for (const id of logic?.samples ?? []) expect(SERVED[id], id).toBeDefined();
    expect(Array.from(SEQUENCE_NODES)).toEqual(['gr5_sequences']);
  });
});

// ── Hand-picked shapes ────────────────────────────────────────────────────────

const T = (...xs: Array<string | null>): SequenceInput['terms'] => xs.map((x, i) => (x === null ? { pos: i + 1, gap: true as const } : { pos: i + 1, text: x }));

const HAND: Array<[string, SequenceInput, string[]]> = [
  ['add, gaps at both ends', { id: 'h1', mode: 'fill', terms: T(null, '34', '51', '68', null) }, ['17', '85']],
  ['add, going down', { id: 'h2', mode: 'fill', terms: T('63', '54', '45', '36', null, null) }, ['27', '18']],
  ['add, halves', { id: 'h3', mode: 'fill', terms: T('1/2', '2/2', '3/2', '4/2', '5/2', null, null) }, ['3', '7/2']],
  ['multiply, times 3', { id: 'h4', mode: 'fill', terms: T('1', '3', '9', '27', '81', null) }, ['243']],
  ['multiply, divide by 10', { id: 'h5', mode: 'fill', terms: T('0.1', '0.01', '0.001', null, '0.00001') }, ['0.0001']],
  ['growing', { id: 'h6', mode: 'growing', terms: T('2', '5', '10', '17', '26', null, null), asked: [6, 7], growingTaught: true }, ['37', '50']],
  ['far', { id: 'h7', mode: 'far', terms: T('15', '19', '23', '27'), target: 12 }, ['59']],
  ['far, counted from a later box', { id: 'h8', mode: 'far', terms: T('405', '363', '321', '279', '237'), target: 9, startPos: 5 }, ['69']],
  ['sum by count', { id: 'h9', mode: 'sum', terms: T('5', '8', '11'), count: 15, unit: 'rows' }, ['390']],
  ['sum to an end term', { id: 'h10', mode: 'sum', terms: T('5', '8', '11'), end: '50' }, ['440']],
  ['sum with a stated jump', { id: 'h11', mode: 'sum', terms: T('120'), statedJump: rq(15), count: 7, unit: 'matches' }, ['1155']],
  ['first n natural numbers', { id: 'h12', mode: 'sum', terms: [], count: 20, firstN: 'natural' }, ['210']],
  ['first n even numbers', { id: 'h13', mode: 'sum', terms: [], count: 25, firstN: 'even' }, ['650']],
  ['first n odd numbers', { id: 'h14', mode: 'sum', terms: [], count: 8, firstN: 'odd' }, ['64']],
  ['odd one out', { id: 'h15', mode: 'odd', terms: T('16', '32', '48', '65', '80', '96') }, ['65']],
  ['odd one out, at the end', { id: 'h16', mode: 'odd', terms: T('1', '8', '15', '22', '29', '38') }, ['38']],
  ['middle out, odd numbers', { id: 'h17', mode: 'middle', terms: [], middle: { count: 7, average: rq(31), step: 2, kind: 'odd', pick: 'largest' } }, ['37']],
  ['middle out, smallest', { id: 'h18', mode: 'middle', terms: [], middle: { count: 5, average: rq(24), step: 1, kind: 'natural', pick: 'smallest' } }, ['22']],
];

describe('sequence strip generator: shapes', () => {
  for (const [name, input, answer] of HAND) {
    it(name, () => {
      const scene = buildSequenceScene(input);
      expect(scene, whyNotSequence(input) ?? '').not.toBeNull();
      if (!scene) return;
      expect(scene.expect.printed).toEqual(answer);
      expect(sequenceProblems(scene)).toEqual([]);
      const mine = independent(scene, name);
      mine.forEach((v, i) => expect(feq(v, fparse(answer[i]))).toBe(true));
      expect(scene.lines.flatMap((l) => l.frames).filter((fr) => fr.ask).length).toBeLessThanOrEqual(2);
    });
  }

  it('says a three-term doubling rule comes from doubling, and refuses it unless the lesson states it', () => {
    const terms = T('2', '4', '8', null);
    expect(buildSequenceScene({ id: 'd1', mode: 'fill', terms })).toBeNull();
    const scene = buildSequenceScene({ id: 'd1', mode: 'fill', terms, statesMultiply: true });
    expect(scene?.expect.printed).toEqual(['16']);
    if (!scene) return;
    expect(scene.lines.some((l) => l.frames.some((fr) => fr.say.includes('The rule comes from doubling each time')))).toBe(true);
    expect(sequenceProblems(scene)).toEqual([]);
  });

  it('refuses what is not one plain rule', () => {
    const refusals: Array<[string, SequenceInput]> = [
      ['primes', { id: 'r1', mode: 'fill', terms: T('2', '3', '5', '7', '11', null) }],
      ['a cycle', { id: 'r2', mode: 'fill', terms: T('1', '2', '3', '1', '2', null) }],
      ['squares without a jumps row', { id: 'r3', mode: 'fill', terms: T('1', '4', '9', '16', null) }],
      ['squares as growing jumps, untaught', { id: 'r4', mode: 'growing', terms: T('49', '36', '25', '16', null) }],
      ['Fibonacci', { id: 'r5', mode: 'fill', terms: T('1', '1', '2', '3', '5', '8', null) }],
      ['Fibonacci even with jumps taught', { id: 'r6', mode: 'growing', terms: T('1', '2', '3', '5', '8', null), growingTaught: true }],
      ['two rules disagree (1, 2, 4 could add 1, 2, 3)', { id: 'r7', mode: 'fill', terms: T('1', '2', '4', null) }],
      ['an odd one out with two spoilers', { id: 'r8', mode: 'odd', terms: T('2', '4', '7', '8', '11', '12') }],
      ['middle out with an even count', { id: 'r9', mode: 'middle', terms: [], middle: { count: 6, average: rq(30), step: 1, kind: 'natural', pick: 'largest' } }],
      ['a far term too far for the board', { id: 'r10', mode: 'far', terms: T('1', '2', '3'), target: 5000 }],
      ['a fill with too many boxes', { id: 'r11', mode: 'fill', terms: T('1', '2', '3', null, null, null, null, null, null, null, null, null, null) }],
    ];
    for (const [name, input] of refusals) expect(buildSequenceScene(input), name).toBeNull();
  });

  it('refuses lessons it cannot read truthfully', () => {
    const write = (id: string, text: string, tone?: 'answer') => ({ op: 'write' as const, id, text, label: true, ...(tone ? { tone } : {}) });
    // The answer before the working.
    const early: TeachBeat[] = [
      { say: 'Here is the pattern.', board: [write('s', '3, 7, 11, 15, ?')] },
      { say: 'It is 19.', board: [write('a', 'Next: 19', 'answer')] },
      { say: 'Here is why.', board: [write('f', '15 + 4 = 19')] },
    ];
    expect(sequenceFromLesson('t1', early, '19')).toBeNull();
    // A jump note that is not true of its gap.
    const note: TeachBeat[] = [
      { say: 'Here is the pattern.', board: [write('s', '3, 7, 11, 15, ?')] },
      { say: 'Plus 5.', board: [{ op: 'note', line: 's', target: { text: '7' }, text: '+5', place: 'above' }] },
      { say: 'So 19.', board: [write('f', '15 + 4 = 19')] },
      { say: 'The answer is 19.', board: [write('a', '19', 'answer')] },
    ];
    expect(whyNotSequenceLesson('t2', note, '19')).toMatch(/not true/);
    // The same lesson with a true note is served, and "None of these" never is.
    const good: TeachBeat[] = note.map((b, i) => (i === 1 ? { say: 'Plus 4.', board: [{ op: 'note', line: 's', target: { text: '7' }, text: '+4', place: 'above' }] } : b));
    expect(sequenceFromLesson('t3', good, '19')).not.toBeNull();
    expect(sequenceFromLesson('t3', good, 'None of these')).toBeNull();
    // A key that is our answer printed another way.
    expect(whyNotSequenceLesson('t3', good, '019')).toMatch(/differently/);
  });

  it('reads a run off a line', () => {
    expect(findRun('15, 19, 23, 27, …   12th term = ?')?.items.map((i) => i.text)).toEqual(['15', '19', '23', '27']);
    expect(findRun('5, 8, 11, … 50.   Total = ?')?.end).toBe('50');
    expect(findRun('Rows: 5, 9, 13, …   12 rows, then 100 left.')?.end).toBeUndefined();
    expect(findRun('__, 34, 51, 68, __')?.items.filter((i) => i.gap).length).toBe(2);
    expect(findRun('45 − 7 = 38')).toBeNull();
    expect(keyedTerms('₹1,395')).toEqual(['1395']);
    expect(keyedTerms('32, 64')).toEqual(['32', '64']);
    expect(keyedTerms('7 rings, 2 left')).toBeNull();
  });
});

// ── Mutations: every truth rule bites ─────────────────────────────────────────

describe('sequence strip truth rules bite', () => {
  const get = (id: string): SequenceScene => {
    const s = SERVED[id];
    if (!s) throw new Error('not served: ' + id);
    return clone(s);
  };
  const bites = (name: string, scene: SequenceScene) => expect(sequenceProblems(scene).length, name).toBeGreaterThan(0);
  const findBox = (s: SequenceScene, pred: (b: SequenceScene['boxes'][number]) => boolean) => {
    const b = s.boxes.find(pred);
    if (!b) throw new Error('no such box');
    return b;
  };

  it('1. a known mode', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    (s as unknown as { mode: string }).mode = 'zigzag';
    bites('mode', s);
  });

  it('2. a given box prints the question\'s term', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    findBox(s, (b) => b.given).text = '35';
    bites('given text', s);
    const t = get('IPMTB_grade5_ch03_q028');
    t.boxes.push({ ...t.boxes[0] });
    bites('duplicate box', t);
  });

  it('3. the rule reproduces every given term (a changed term)', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    const b = findBox(s, (x) => x.given && x.pos === 4);
    b.text = '69';
    b.value = rq(69);
    s.given = s.given.map((g) => (g.pos === 4 ? { pos: 4, text: '69' } : g));
    bites('changed term', s);
  });

  it('4. enough terms: a three-term multiply must say where its rule comes from', () => {
    const s = get('IPMTB_grade5_ch03_q038');
    for (const l of s.lines) for (const fr of l.frames) fr.say = fr.say.replace('The rule comes from doubling each time: each', 'Each');
    bites('doubling unsaid', s);
  });

  it('5. an arc\'s label is its jump', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    s.arcs[0].text = '+18';
    bites('arc label', s);
    const t = get('IPMTB_grade5_ch03_q028');
    t.arcs[0].by = rq(18);
    bites('arc amount', t);
    const u = get('IPMTB_grade5_ch03_q028');
    u.arcs[0].to = u.arcs[0].from;
    bites('arc ends', u);
  });

  it('6. odd one out: the breaking arcs are the odd box\'s', () => {
    const s = get('IPMTB_grade5_ch03_q006');
    const fit = s.arcs.find((a) => a.fits && a.tier === 1);
    if (!fit) throw new Error('no fitting arc');
    fit.fits = false;
    bites('arc drawn as breaking', s);
    const t = get('IPMTB_grade5_ch03_q006');
    findBox(t, (b) => b.role === 'odd').role = undefined;
    findBox(t, (b) => b.pos === 2).role = 'odd';
    bites('wrong odd box', t);
  });

  it('7. growing: a jumps-row chip copies its arc', () => {
    const s = get('IPMTB_grade5_ch03_q025');
    s.chips[1].value = rq(6);
    s.chips[1].text = '6';
    bites('chip', s);
  });

  it('8. every box is the rule\'s value at its place', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    const b = findBox(s, (x) => !x.given);
    b.value = rq(86);
    b.text = '86';
    bites('box value', s);
  });

  it('9. the long arc counts the jumps', () => {
    const s = get('EXT_G5_FP_2021_005');
    if (!s.run) throw new Error('no run');
    s.run.jumps = 12;
    bites('jump count', s);
    const t = get('EXT_G5_FP_2021_005');
    if (!t.run) throw new Error('no run');
    t.run.total = '+48';
    bites('run total', t);
  });

  it('10. a rainbow joins i and n + 1 − i and adds them', () => {
    const s = get('AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c');
    s.pairs[0].sum = rq(53);
    s.pairs[0].text = '53';
    bites('pair total', s);
    const t = get('AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c');
    t.pairs[1].b = t.pairs[0].b;
    bites('pair ends', t);
  });

  it('11. a counted sum\'s count', () => {
    const s = get('AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c');
    s.count = 16;
    bites('count', s);
  });

  it('12. middle out: the middle box is the average', () => {
    const s = get('EXT_G5_WS_B2_013');
    s.stated = { average: rq(33) };
    bites('average', s);
    const t = get('EXT_G5_WS_B2_013');
    t.count = 6;
    bites('even count', t);
  });

  it('13. every row is true', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    const row = s.lines.find((l) => l.kind === 'fill' && l.tokens);
    if (!row?.tokens) throw new Error('no fill row');
    row.tokens[row.tokens.length - 1].text = '86';
    bites('row result', s);
  });

  it('14. every number comes from the board', () => {
    const s = get('EXT_G5_FP_2021_005');
    const row = s.lines.find((l) => l.kind === 'fill' && l.tokens);
    if (!row) throw new Error('no fill row');
    row.frames[0].from = { ...row.frames[0].from, t0: ['b:b99'] };
    bites('source not on the board', s);
    const t = get('EXT_G5_FP_2021_005');
    const r2 = t.lines.find((l) => l.kind === 'fill' && l.tokens);
    if (!r2) throw new Error('no fill row');
    const fromT = { ...r2.frames[0].from };
    delete fromT.t0;
    r2.frames[0].from = fromT;
    bites('number from nothing', t);
  });

  it('15. nothing is rounded', () => {
    const s = get('IPMTB_grade5_ch03_q014');
    const b = findBox(s, (x) => x.role === 'answer' && x.value.d === 2);
    b.text = '3.5';
    bites('fraction printed as a decimal', s);
    const t = get('IPMTB_grade5_ch03_q040');
    const c = findBox(t, (x) => x.role === 'answer');
    c.text = '0.0010000001';
    bites('more than 6 places', t);
  });

  it('16. the answer boxes print the expected answer', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    s.expect.printed = ['17', '86'];
    bites('expect', s);
  });

  it('17. the scene ends on a ticked check or a ringed answer', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    for (const l of s.lines) for (const fr of l.frames) {
      delete fr.tick;
      delete fr.ringBoxes;
      delete fr.ringRow;
    }
    bites('no ending', s);
  });

  it('18. turns, movers and spoken words', () => {
    const s = get('IPMTB_grade5_ch03_q028');
    const ask = s.lines.flatMap((l) => l.frames).find((fr) => fr.ask)?.ask;
    if (!ask) throw new Error('no ask');
    ask.choices = [ask.choices[0], ask.choices[0], ask.choices[0]];
    bites('same choices', s);
    const t = get('IPMTB_grade5_ch03_q028');
    t.lines[1].frames[0].say = '51 − 34 = 17.';
    bites('symbols spoken', t);
    const u = get('IPMTB_grade5_ch03_q028');
    u.lines[1].frames[0].say = 'That is wrong.';
    bites('a word we never say', u);
    const v = get('IPMTB_grade5_ch03_q028');
    const asks = v.lines.flatMap((l) => l.frames).filter((fr) => fr.ask);
    const extra = v.lines.flatMap((l) => l.frames).filter((fr) => !fr.ask).slice(1, 3);
    for (const fr of extra) fr.ask = asks[0].ask;
    bites('more than two turns', v);
    const w = get('AIGEN_grade5_a58b48cf-6b71-4d3b-904e-a16f27fc528c');
    const fr0 = w.lines[0].frames[0];
    fr0.arcs = w.arcs.map((a) => a.id).concat(w.arcs.map((a) => a.id));
    bites('too many movers', w);
  });
});

// ── The board fits every stage ────────────────────────────────────────────────

describe('sequence strip on the stage', () => {
  const STAGES: Array<[string, number, number]> = [['phone', 340, 300], ['phone column', 340, 288], ['tablet', 600, 400], ['laptop', 830, 530]];
  for (const [name, w, h] of STAGES) {
    it(`fits every served scene on a ${name} stage (${w} × ${h}) with child text at 20px or more`, () => {
      const bad: string[] = [];
      for (const [id, scene] of Object.entries(SERVED)) {
        const lay = sequenceLayout(scene, w, h);
        if (!lay.fits) bad.push(`${id} (${scene.mode}) font ${lay.boxFont} rowsW ${lay.rowsW} rowsTop ${lay.rowsTop}`);
        expect(lay.boxFont).toBeGreaterThanOrEqual(20);
        expect(lay.labelFont).toBeGreaterThanOrEqual(20);
        expect(lay.rowFont).toBeGreaterThanOrEqual(20);
        if (Object.values(lay.boxes).some((b) => b.x < 0 || b.x + b.w > w)) bad.push(`${id}: a box off the board`);
      }
      expect(bad).toEqual([]);
    });
  }
});
