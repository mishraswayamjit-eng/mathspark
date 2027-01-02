/**
 * The square and root board ('squares', design/living-maths/boards/square-root.md):
 * every Grade 5 squares question with a lesson, its scene checked by the truth rules
 * and its answer worked out again here, independently of the board's own code; each
 * shape and each refusal by hand; a mutation for every truth rule; and the proof that
 * putting the board before the expressions board moves no question outside its chapter.
 *
 *   SQUARES_DUMP=<file>  also writes every question with its reading and scene as text,
 *                        for reading by eye (keep it outside the repo).
 */

import { readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { numbersIn } from '@/lib/living/lessonParts';
import { BOARDS, type BoardLogic } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import { buildSquareScene, defaultMethod, whySquareNot, type SquareSceneInput } from '@/lib/living/squares/build';
import { squareProblems } from '@/lib/living/squares/checks';
import { SQUARE_NODES, squaresFromLesson, squaresReading } from '@/lib/living/squares/fromLesson';
import { stripWidths } from '@/lib/living/squares/layout';
import { squaresLogic } from '@/lib/living/squares/logic';
import { squareBoardAt } from '@/lib/living/squares/state';
import type { SquareScene } from '@/lib/living/squares/types';

interface BankQuestion {
  id: string;
  source?: string;
  questionText?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const BANK_DIR = path.join(process.cwd(), 'data', 'bank', 'grade5');

function bank(node: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(BANK_DIR, `${node}.json`), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

const opsOf = (beats: TeachBeat[]) => beats.flatMap((b) => b.board ?? []);
const clone = (s: SquareScene): SquareScene => JSON.parse(JSON.stringify(s)) as SquareScene;

// ── An independent answer: from the question's own words and numbers, not the board's ──

/** Whole square root by counting up, or NaN. */
function root(n: number): number {
  let r = 0;
  while (r * r < n) r++;
  return r * r === n ? r : NaN;
}

/**
 * The answer to a squares question, worked out from the bank question's text alone (the
 * board reads the lesson; this reads the question). Returns null for wordings it does not
 * know, which the test counts.
 */
function answerFromQuestion(q: BankQuestion): number | null {
  const t = (q.questionText ?? '').replace(/(\d),(?=\d{3})/g, '$1').replace(/\s+/g, ' ');
  let m: RegExpExecArray | null;
  if ((m = /√x \+ (\d+) = (\d+)/.exec(t))) return (+m[2] - +m[1]) ** 2;
  if ((m = /square root of (\d+)/i.exec(t)) || (m = /√(\d+) = \?/.exec(t))) return root(+m[1]);
  if ((m = /^(?:find|what is) the square of (\d+)\b/i.exec(t)) || (m = /^(\d+)² = \?/.exec(t))) return (+m[1]) ** 2;
  if ((m = /least number (?:that )?(?:must|should) be (added to|subtracted from) (\d+)/i.exec(t))) {
    const N = +m[2];
    let k = 0;
    while ((k + 1) * (k + 1) <= N) k++;
    return /added/i.test(m[1]) ? (k + 1) * (k + 1) - N : N - k * k;
  }
  if ((m = /(least|smallest|greatest|largest) number of (\d|four|three) digits/i.exec(t))) {
    const d = { three: 3, four: 4 }[m[2] as 'three' | 'four'] ?? +m[2];
    let k = 1;
    if (/least|smallest/i.test(m[1])) { while (k * k < 10 ** (d - 1)) k++; return k * k; }
    while ((k + 1) * (k + 1) < 10 ** d) k++;
    return k * k;
  }
  if (/which (?:one )?of the following (?:numbers )?is (not )?a (?:perfect )?square/i.test(t)) {
    const not = /is not a/i.test(t);
    const fits = q.options.map((o) => numbersIn(o.text)).filter((ns) => ns.length === 1 && (Number.isNaN(root(ns[0])) === not)).map((ns) => ns[0]);
    return fits.length === 1 ? fits[0] : null;
  }
  return null;
}

// ── Every question in the chapter ───────────────────────────────────────────

interface Row {
  id: string;
  served: boolean;
  shape: string | null;
  why?: string;
  goal?: string;
  how?: string;
  handBack?: boolean;
  scene?: SquareScene;
}

const ROWS: Row[] = [];
const QUESTIONS = bank('gr5_squares');
for (const q of QUESTIONS) {
  const lesson = LESSONS[q.id];
  if (!lesson) { ROWS.push({ id: q.id, served: false, shape: 'no lesson' }); continue; }
  const living = squaresFromLesson(q.id, lesson.beats, correctText(q));
  const reading = squaresReading(q.id, lesson.beats, correctText(q));
  ROWS.push({
    id: q.id,
    served: !!living,
    shape: reading.shape,
    why: reading.why,
    goal: living?.scene.goal,
    how: living?.scene.how,
    handBack: living ? living.after.length > 0 : undefined,
    scene: living?.scene,
  });
}

if (process.env.SQUARES_DUMP) {
  const out: string[] = [];
  for (const r of ROWS) {
    const q = QUESTIONS.find((x) => x.id === r.id)!;
    out.push(`=== ${r.id} key=${correctText(q)} served=${r.served} shape=${r.shape}${r.scene ? ` goal=${r.scene.goal}${r.how ? '/' + r.how : ''}${r.handBack ? ' HANDBACK' : ''}` : ''}`);
    if (r.scene) for (const l of r.scene.lines) out.push(`   ${l.kind}: ${l.text ?? ''} | ${l.frames.map((f) => f.say + (f.ask ? ` [ASK ${f.ask.prompt} ${f.ask.choices.join('/')}]` : '')).join(' / ')}`);
    else {
      const lesson = LESSONS[r.id];
      if (lesson) {
        const reading = squaresReading(r.id, lesson.beats, correctText(q));
        out.push(`   refused at ${reading.shape}: ${reading.why}`);
      }
    }
  }
  writeFileSync(process.env.SQUARES_DUMP, out.join('\n'));
}

describe('Grade 5 gr5_squares: every served question', () => {
  for (const r of ROWS.filter((x) => x.served)) {
    const q = QUESTIONS.find((x) => x.id === r.id)!;
    const lesson = LESSONS[q.id];
    it(`${q.id}: ${r.scene!.title}`, () => {
      const living = squaresFromLesson(q.id, lesson.beats, correctText(q))!;
      expect(squareProblems(living.scene)).toEqual([]);
      expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
      if (living.after.length === 0) {
        // The scene ends on the keyed answer.
        expect(numbersIn(correctText(q))).toEqual([living.scene.expect.value]);
        const ring = living.scene.lines.find((l) => l.kind === 'result')!;
        expect(numbersIn(ring.text ?? '')).toContain(living.scene.expect.value);
      } else {
        // The lesson's own ending takes over, with its whole board under it.
        expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
        const plan = livingPlan(living);
        expect(opsOf(plan.beats)).toEqual(opsOf(lesson.beats));
      }
      const plan = livingPlan(living);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
      // The board can be drawn at every step.
      for (const c of cursorsOf(living.scene)) squareBoardAt(living.scene, c);
    });
  }
});

describe('gr5_squares: the answer, worked out again from the question', () => {
  it('agrees with every served scene that ends on the key, for every wording it knows', () => {
    let known = 0;
    for (const r of ROWS.filter((x) => x.served && !x.handBack)) {
      const q = QUESTIONS.find((x) => x.id === r.id)!;
      const mine = answerFromQuestion(q);
      expect(numbersIn(correctText(q)), q.id).toEqual([r.scene!.expect.value]);
      if (mine === null) continue;
      known++;
      expect(mine, q.id).toBe(r.scene!.expect.value);
    }
    // Most served questions are worded in a way this reader knows (root equations, roots,
    // squares, add or take away, digits, which option); story questions it skips.
    // 65 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(known).toBeGreaterThanOrEqual(55);
  });
});

// ── The questions served from 30 Dec 2026, each worked out again from its own words ──

/** Every number in the question text, commas in thousands removed. */
const nums = (t: string): number[] => (t.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) ?? []).map(Number);
const sq = (n: number) => n * n;
function primesBetween(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let n = lo; n <= hi; n++) {
    let p = n > 1;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; }
    if (p) out.push(n);
  }
  return out;
}
/** Every four-digit number made from exactly these digits (no leading 0) that is a square. */
function squaresFromDigits(ds: number[]): number[] {
  const out = new Set<number>();
  const go = (left: number[], acc: string) => {
    if (left.length === 0) { if (acc[0] !== '0' && !Number.isNaN(root(Number(acc)))) out.add(Number(acc)); return; }
    left.forEach((d, i) => go([...left.slice(0, i), ...left.slice(i + 1)], acc + d));
  };
  go(ds, '');
  return Array.from(out).sort((a, b) => a - b);
}

/**
 * For each question first served on 30 Dec 2026: [the scene's own value, the keyed answer],
 * worked out from the question text alone. For a hand-back the scene's value is the root
 * the board finds and the key is what the lesson's own ending reaches from it.
 */
const NEW_SERVED: Record<string, (t: string, q: BankQuestion) => [number, number]> = {
  VAR2_EXT_G5_WS_B5_003_01: (t) => { const r = root(nums(t)[0]); return [r, r]; },
  // 100 flowers a basket, 4 baskets: temples × temples = 400.
  IPMTB_grade5_ch04_q013: (t) => { const [per, baskets] = nums(t); const r = root(per * baskets); return [r, r]; },
  // A border of 76 tiles on a square of side s is 4s − 4, so s = (76 + 4) ÷ 4.
  'AIGEN_grade5_d1258e2b-ee26-4aa6-96dd-b95e249144d9': (t) => { const s = (nums(t)[0] + 4) / 4; return [sq(s), sq(s)]; },
  'AIGEN_grade5_afcda5cb-5f01-4e9b-ad14-6f127bff29df': (t) => { const [a, b] = nums(t); return [sq(a) - sq(b), sq(a) - sq(b)]; },
  'AIGEN_grade5_e419e561-ff8c-4daf-bae2-02021e8fdf47': (t) => { const [, a, b] = nums(t); return [sq(b) - sq(a), sq(b) - sq(a)]; },
  // Twice the sum of two consecutive numbers is 18: a + (a + 1) = 9.
  EXT_G5_WS_B5_013: (t) => { const a = (nums(t)[0] / 2 - 1) / 2; return [sq(a) + sq(a + 1), sq(a) + sq(a + 1)]; },
  EXT_G5_FP_2022_007: () => { const ps = primesBetween(10, 99); const v = sq(ps[ps.length - 1]) + sq(ps[0]); return [v, v]; },
  EXT_G5_WS_B5_011: (t) => { const [m, n] = nums(t); return [sq(m) + sq(n), sq(m) + sq(n)]; },
  // 196 in a square, the last 2 rows sit: (r − 2) rows of r stand.
  'AIGEN_grade5_7a3ad5fa-f41b-4ebd-b11c-0258d8068800': (t) => { const [N, k] = nums(t); const r = root(N); return [r, (r - k) * r]; },
  // 5 metres added to each side gives 576: the old side is √576 − 5.
  'AIGEN_grade5_c6ab10b2-4525-4d4d-a7bd-2b183f0da88f': (t) => { const [k, N] = nums(t); const r = root(N); return [r, r - k]; },
  // Which option is a square: the one option with a whole root.
  EXT_G5_WS_B5_002: (_t, q) => { const fit = q.options.map((o) => Number(o.text)).filter((o) => !Number.isNaN(root(o))); return [fit.length === 1 ? fit[0] : NaN, fit[0]]; },
  // As many pencils in a box as there are boxes: the total is a square.
  EXT_G5_WS_B5_024: (_t, q) => { const fit = q.options.map((o) => Number(o.text)).filter((o) => !Number.isNaN(root(o))); return [fit.length === 1 ? fit[0] : NaN, fit[0]]; },
  IPMTB_grade5_ch04_q030: (t) => { const v = squaresFromDigits(nums(t))[0]; return [v, v]; },
  IPMTB_grade5_ch04_q031: (t) => { const all = squaresFromDigits(nums(t)); const v = all[all.length - 1]; return [v, v]; },
  // From 1015 down to the greatest three-digit square.
  EXT_G5_FP_2022_003: (t) => { let k = 1; while (sq(k + 1) < 1000) k++; const v = nums(t)[0] - sq(k); return [v, v]; },
  // x² − 15² = 64.
  'AIGEN_grade5_11c4b58f-95a7-4b0c-b7d5-90d81de16586': (t) => { const [n, k] = nums(t); const r = root(k + sq(n)); return [r, r]; },
  IPMTB_grade5_ch04_q008: (t) => { const [a, b] = nums(t); const r = root(sq(a) + sq(b)); return [r, r]; },
  // 6² + Z² = 10².
  EXT_G5_WS_B5_012: (t) => { const [a, c] = nums(t); const r = root(sq(c) - sq(a)); return [r, r]; },
};

describe('gr5_squares: the questions served from 30 Dec 2026, worked out again', () => {
  for (const [id, work] of Object.entries(NEW_SERVED)) {
    it(id, () => {
      const q = QUESTIONS.find((x) => x.id === id)!;
      const r = ROWS.find((x) => x.id === id)!;
      expect(r.served, r.why).toBe(true);
      const [value, key] = work(q.questionText ?? '', q);
      expect(numbersIn(correctText(q))).toEqual([key]);
      expect(r.scene!.expect.value).toBe(value);
      expect(r.handBack).toBe(value !== key);
    });
  }
});

/** Served per shape, on 30 Dec 2026. Raise when the board grows; never lower. */
const SHAPE_FLOORS: Record<string, number> = {
  rootEquation: 36,
  // root 25, square 33 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
  root: 18,
  square: 24,
  nearest: 9,
  boundary: 4,
  grow: 8,
  which: 7,
  twoSquares: 5,
  rootOfSum: 3,
};

describe('gr5_squares coverage', () => {
  it('serves at least its floor for each shape', () => {
    const by: Record<string, number> = {};
    for (const r of ROWS) if (r.served) by[r.goal!] = (by[r.goal!] ?? 0) + 1;
    // eslint-disable-next-line no-console
    console.log('squares coverage', JSON.stringify({ served: ROWS.filter((r) => r.served).length, of: ROWS.length, by, handBack: ROWS.filter((r) => r.handBack).length }));
    for (const [shape, floor] of Object.entries(SHAPE_FLOORS)) expect(by[shape] ?? 0, shape).toBeGreaterThanOrEqual(floor);
  });

  it('serves 120 of the 166, five of them handing back to the lesson', () => {
    // 170 and 130 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    // 154 and 114 until 3 Jan 2027: the Easy round added 12 (G5D_SQUARES_*, scripts/authoring/build_g5_easy.py), 6 served.
    expect(ROWS.length).toBe(166);
    expect(ROWS.filter((r) => r.served).length).toBeGreaterThanOrEqual(120);
    expect(ROWS.filter((r) => r.handBack).map((r) => r.id).sort()).toEqual([
      'AIGEN_grade5_7a3ad5fa-f41b-4ebd-b11c-0258d8068800', // √196 = 14, then 14 × 12 = 168 still standing
      'AIGEN_grade5_c6ab10b2-4525-4d4d-a7bd-2b183f0da88f', // √576 = 24, then 24 − 5 = 19
      'AIGEN_grade5_d6446615-ea54-4e31-8414-3703da1e62f2', // 23 × 23 = 529, then 529 − 45 = 484
      'EXT_G5_WS_B5_003', // 11² = 121, then its successor 122
      'EXT_G5_WS_B5_006', // 97² = 9409, then the place chart: hundreds digit 4
    ]);
  });

  it('refuses every other question for a reason it can name', () => {
    for (const r of ROWS) if (!r.served) expect(r.why, r.id).toBeTruthy();
  });
});

// ── Each shape by hand ──────────────────────────────────────────────────────

const SHAPE_CASES: Array<[string, SquareSceneInput, number]> = [
  ['square, tables (tiles)', { id: 's7', goal: 'square', given: { n: 7 } }, 49],
  ['square, tiles cut after 10', { id: 's12', goal: 'square', given: { n: 12 } }, 144],
  ['square, strips in two', { id: 's14', goal: 'square', given: { n: 34 } }, 1156],
  ['square, strips in three', { id: 's125', goal: 'square', given: { n: 125 }, methods: { 125: { kind: 'split', parts: [100, 20, 5] } } }, 15625],
  ['square, round up and take back', { id: 's39', goal: 'square', given: { n: 39 }, methods: { 39: { kind: 'roundUp', m: 1 } } }, 1521],
  ['square, round up by 3', { id: 's97', goal: 'square', given: { n: 97 }, methods: { 97: { kind: 'roundUp', m: 3 } } }, 9409],
  ['root, fences and two candidates', { id: 'r484', goal: 'root', given: { N: 484 } }, 22],
  ['root, the larger candidate', { id: 'r784', goal: 'root', given: { N: 784 } }, 28],
  ['root, ends in 5', { id: 'r625', goal: 'root', given: { N: 625 } }, 25],
  ['root, walking up', { id: 'r81', goal: 'root', given: { N: 81 } }, 9],
  ['root equation', { id: 'eq', goal: 'rootEquation', given: { a: 10, b: 22 } }, 144],
  ['root equation, a big root', { id: 'eq2', goal: 'rootEquation', given: { a: 4, b: 29 } }, 625],
  ['least to add', { id: 'n1', goal: 'nearest', given: { N: 1400, add: true } }, 44],
  ['least to take away', { id: 'n2', goal: 'nearest', given: { N: 386, add: false } }, 25],
  ['left over', { id: 'n3', goal: 'nearest', given: { N: 850, add: false, left: true }, methods: { 29: { kind: 'roundUp', m: 1 } } }, 9],
  ['least square with 4 digits', { id: 'b1', goal: 'boundary', given: { N: 1000, digits: 4, greatest: false } }, 1024],
  ['greatest square with 4 digits', { id: 'b2', goal: 'boundary', given: { N: 9999, digits: 4, greatest: true }, methods: { 99: { kind: 'roundUp', m: 1 } } }, 9801],
  ['grow by a row and a column', { id: 'g1', goal: 'grow', how: 'rowColumn', given: { n: 15, S: 225 } }, 31],
  ['grow by a border', { id: 'g2', goal: 'grow', how: 'border', given: { n: 14, S: 196 } }, 60],
  ['grow by 5 on two sides', { id: 'g3', goal: 'grow', how: 'twoSides', given: { n: 9, S: 81, k: 5 } }, 115],
  ['the gap backwards, small square', { id: 'g4', goal: 'grow', how: 'gap', given: { g: 39, bigger: false } }, 361],
  ['the gap backwards, bigger square', { id: 'g5', goal: 'grow', how: 'gap', given: { g: 45, bigger: true } }, 529],
  ['which is a square', { id: 'w1', goal: 'which', given: { options: [554, 289, 111, 69], not: false }, settle: [
    { option: 3, as: 'gap', k: 8 }, { option: 2, as: 'gap', k: 10 }, { option: 1, as: 'lands', r: 17, work: true }, { option: 0, as: 'gap', k: 23 },
  ] }, 289],
  ['which is not a square, a last digit', { id: 'w2', goal: 'which', given: { options: [529, 144, 117, 625], not: true }, settle: [
    { option: 2, as: 'gap', k: 10 }, { option: 1, as: 'lands', r: 12 }, { option: 0, as: 'lands', r: 23 }, { option: 3, as: 'lands', r: 25 },
  ] }, 117],
  ['which, knocked out by last digits', { id: 'w3', goal: 'which', given: { options: [1440, 1028, 616, 729], not: false }, settle: [
    { option: 0, as: 'lastDigit' }, { option: 1, as: 'lastDigit' }, { option: 2, as: 'gap', k: 24 }, { option: 3, as: 'lands', r: 27, work: true },
  ] }, 729],
  ['which, knocked out by its last two digits', { id: 'w4', goal: 'which', given: { options: [4628, 5665, 6241, 4003], not: false }, settle: [
    { option: 0, as: 'lastDigit' }, { option: 1, as: 'lastTwo' }, { option: 2, as: 'lands', r: 79 }, { option: 3, as: 'lastDigit' },
  ] }, 6241],
  ['square, a tens square in blocks of 100', { id: 's30', goal: 'square', given: { n: 30 } }, 900],
  ['root, a tens root read off blocks of 100', { id: 'r900', goal: 'root', given: { N: 900 } }, 30],
  ['root, a tens root of 8100', { id: 'r8100', goal: 'root', given: { N: 8100 } }, 90],
  ['two squares, bigger take away smaller', { id: 't1', goal: 'twoSquares', given: { n: 15, m: 9, minus: true } }, 144],
  ['two squares, smaller first, take away', { id: 't2', goal: 'twoSquares', given: { n: 8, m: 11, minus: true } }, 57],
  ['two squares added', { id: 't3', goal: 'twoSquares', given: { n: 4, m: 5 } }, 41],
  ['two squares added, the lesson\'s order', { id: 't4', goal: 'twoSquares', given: { n: 97, m: 11, sumFirst: 11 }, methods: { 97: { kind: 'roundUp', m: 3 } } }, 9530],
  ['a number from a sum of two squares', { id: 'q1', goal: 'rootOfSum', given: { n: 3, m: 4 } }, 5],
  ['a number from a difference of two squares', { id: 'q2', goal: 'rootOfSum', given: { n: 6, m: 10, minus: true } }, 8],
  ['a number whose square less a square is given', { id: 'q3', goal: 'rootOfSum', given: { n: 15, k: 64 } }, 17],
  ['taken away to reach the greatest three-digit square', { id: 'n4', goal: 'nearest', given: { N: 1015, add: false, digits: 3 } }, 54],
  ['least four-digit square from given digits', { id: 'b3', goal: 'boundary', given: { N: 1000, digits: 4, greatest: false, uses: [2, 4, 0, 1] } }, 1024],
  ['greatest four-digit square from given digits', { id: 'b4', goal: 'boundary', given: { N: 9999, digits: 4, greatest: true, uses: [1, 8, 9, 0] }, methods: { 99: { kind: 'roundUp', m: 1 } } }, 9801],
];

describe('square and root generator: shapes', () => {
  for (const [name, input, value] of SHAPE_CASES) {
    it(`${name}: ${value}`, () => {
      const scene = buildSquareScene(input);
      expect(scene, whySquareNot(input) ?? '').not.toBeNull();
      if (!scene) return;
      expect(scene.expect.value).toBe(value);
      expect(squareProblems(scene)).toEqual([]);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
      const cursors = cursorsOf(scene);
      const end = squareBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.ringRows.size).toBe(1);
      expect(end.ticks.has(scene.lines.length - 1)).toBe(true);
      // Every row is complete at the end.
      scene.lines.forEach((l, i) => { if (l.tokens) expect(end.visible.get(i)?.size).toBe(l.tokens.length); });
      if (scene.goal === 'which') expect(cursors.length).toBeLessThanOrEqual(16);
    });
  }

  it('works a square out the lesson\'s way, or tables then tens and units', () => {
    expect(defaultMethod(9)).toEqual({ kind: 'table' });
    expect(defaultMethod(12)).toEqual({ kind: 'split', parts: [10, 2] });
    expect(defaultMethod(47)).toEqual({ kind: 'split', parts: [40, 7] });
    expect(defaultMethod(125)).toEqual({ kind: 'split', parts: [100, 20, 5] });
    expect(defaultMethod(30)).toBeNull();
    // Tiles only up to 12 on a side; above that the square is a shape cut into strips.
    const s13 = buildSquareScene({ id: 't13', goal: 'square', given: { n: 13 } })!;
    expect(s13.pictures.some((p) => p.kind === 'tiles')).toBe(false);
    const s12 = buildSquareScene({ id: 't12', goal: 'square', given: { n: 12 } })!;
    expect(s12.pictures.find((p) => p.kind === 'tiles')).toMatchObject({ side: 12, cutAfter: 10 });
  });
});

describe('square and root generator: what it refuses', () => {
  const REFUSE: Array<[string, SquareSceneInput, RegExp]> = [
    ['a number that is not a square', { id: 'x1', goal: 'root', given: { N: 50 } }, /not a square/],
    ['a tens root above 90 (it sits on a fence)', { id: 'x2', goal: 'root', given: { N: 10000 } }, /fence/],
    ['a square of 100 (no blocks above 90)', { id: 'x3', goal: 'square', given: { n: 100 } }, /no way/],
    ['two squares with the same side', { id: 'x14', goal: 'twoSquares', given: { n: 4, m: 4 } }, /two different sides/],
    ['a sum of two squares that is not a square', { id: 'x15', goal: 'rootOfSum', given: { n: 3, m: 5 } }, /34 is not a square/],
    ['a digit puzzle whose square does not use the digits', { id: 'x16', goal: 'boundary', given: { N: 1000, digits: 4, greatest: false, uses: [2, 4, 0, 3] } }, /does not use the digits/],
    ['the greatest three-digit square reached by adding', { id: 'x17', goal: 'nearest', given: { N: 1015, add: true, digits: 3 } }, /only reached by taking away/],
    ['a last-two-digits knock-out on a number ending in 25', { id: 'x18', goal: 'which', given: { options: [4628, 5625, 6241, 4003], not: false }, settle: [
      { option: 0, as: 'lastDigit' }, { option: 1, as: 'lastTwo' }, { option: 2, as: 'lands', r: 79 }, { option: 3, as: 'lastDigit' },
    ] }, /last-two-digits/],
    ['a lesson square that is not ours', { id: 'x4', goal: 'square', given: { n: 12 }, lessonSquares: { 12: 154 } }, /not ours/],
    ['a root equation with root 1', { id: 'x5', goal: 'rootEquation', given: { a: 5, b: 6 } }, /side we can draw/],
    ['nearest to a square itself', { id: 'x6', goal: 'nearest', given: { N: 400, add: true } }, /already a square/],
    ['an even gap backwards', { id: 'x7', goal: 'grow', how: 'gap', given: { g: 40 } }, /not odd/],
    ['a grown square whose old square is not the side squared', { id: 'x8', goal: 'grow', how: 'border', given: { n: 14, S: 200 } }, /old square/],
    ['two options that fit', { id: 'x9', goal: 'which', given: { options: [144, 169, 150], not: false }, settle: [
      { option: 0, as: 'lands', r: 12 }, { option: 1, as: 'lands', r: 13 }, { option: 2, as: 'gap', k: 12 },
    ] }, /exactly one/],
    ['an option nobody settles', { id: 'x10', goal: 'which', given: { options: [144, 150], not: false }, settle: [{ option: 0, as: 'lands', r: 12 }] }, /settled/],
    ['a "which" scene of more than 16 frames', { id: 'x11', goal: 'which', given: { options: [529, 144, 117, 625], not: true }, settle: [
      { option: 2, as: 'gap', k: 10 }, { option: 1, as: 'lands', r: 12, work: true }, { option: 0, as: 'lands', r: 23, work: true }, { option: 3, as: 'lands', r: 25, work: true },
    ] }, /too long/],
    ['layers (not on this board yet)', { id: 'x12', goal: 'layers', given: { n: 15 } }, /not on this board/],
    ['a split that does not add up', { id: 'x13', goal: 'square', given: { n: 14 }, methods: { 14: { kind: 'split', parts: [10, 5] } } }, /^$/],
  ];
  for (const [name, input, why] of REFUSE) {
    it(name, () => {
      if (why.source === '^$') {
        // A split that does not add up is not used: the default split is drawn instead.
        const scene = buildSquareScene(input)!;
        expect(scene.pictures.find((p) => p.kind === 'tiles' || p.kind === 'strips')).toMatchObject({ side: 14 });
        expect(squareProblems(scene)).toEqual([]);
        return;
      }
      expect(buildSquareScene(input)).toBeNull();
      expect(whySquareNot(input)).toMatch(why);
    });
  }

  const LESSON_REFUSALS: Array<[string, string, RegExp]> = [
    ['EXT_G5_FP_2016_003', 'several squares in one line', /several squares/],
    ['EXT_G5_FP_2018_017', '"8 and 15": the key is not one number', /not one whole number/],
    ['AIGEN_grade5_e344c1e4-4633-4147-9ff3-d5e942eae3be', 'the story lists the squares and reads 49 off', /already holds 49/],
    ['EXT_G5_FP_2023_035', 'more than two squares: another square first', /another square \(11\)/],
    ['EXT_G5_WS_B5_008', 'more than two squares: another square first', /another square \(2\)/],
    ['EXT_G5_WS_B5_017', 'prime pairing: the side 14 is never on the story card', /story card/],
    ['EXT_G5_FP_2025_021', 'the story card already holds the answer', /already holds 1024/],
    ['AIGEN_grade5_4795774d-0053-45e7-9bed-8a0ea96b6b46', 'a list of squares before the answer', /list/],
    ['IPMTB_grade5_ch04_q025', '"None of these"', /not one whole number/],
  ];
  for (const [id, name, why] of LESSON_REFUSALS) {
    it(`${id}: ${name}`, () => {
      const q = QUESTIONS.find((x) => x.id === id)!;
      const reading = squaresReading(id, LESSONS[id].beats, correctText(q));
      expect(reading.lesson).toBeNull();
      expect(reading.why).toMatch(why);
    });
  }

  it('refuses a lesson that answers before its working', () => {
    const beats: TeachBeat[] = [
      { say: 'Find the square of 14.', board: [{ op: 'write', id: 'q', text: '14² = ?' }] },
      { say: 'It is 196.', board: [{ op: 'write', id: 'a', text: '14² = 196', tone: 'answer' }] },
      { say: 'Here is why.', board: [{ op: 'write', id: 'w', text: '14 × 14 = 140 + 56' }] },
    ];
    // The answer line itself is the only square idea at or before the answer: the scene starts there.
    const reading = squaresReading('trap', beats, '196');
    expect(reading.why === '' || /answers before/.test(reading.why)).toBe(true);
    const late: TeachBeat[] = [
      { say: 'Find the square root of 484.', board: [{ op: 'write', id: 'q', text: '√484 = ?' }] },
      { say: 'It is 22.', board: [{ op: 'write', id: 'a', text: '√484 = 22', tone: 'answer' }] },
      { say: 'Here is why.', board: [{ op: 'write', id: 'w', text: '20 × 20 = 400' }] },
    ];
    expect(squaresFromLesson('trap2', late, '22')).toBeNull();
  });
});

// ── Every truth rule bites ──────────────────────────────────────────────────

function made(input: SquareSceneInput): SquareScene {
  const s = buildSquareScene(input);
  if (!s) throw new Error(whySquareNot(input) ?? 'no scene');
  expect(squareProblems(s)).toEqual([]);
  return s;
}

type Mutation = [string, SquareSceneInput, (s: SquareScene) => void, RegExp];

const line = (s: SquareScene, text: RegExp) => s.lines.find((l) => text.test(l.text ?? ''))!;
const token = (s: SquareScene, text: RegExp, id: string) => line(s, text).tokens!.find((t) => t.id === id)!;
const frames = (s: SquareScene) => s.lines.flatMap((l) => l.frames);
const stageOps = (s: SquareScene) => frames(s).flatMap((f) => f.stage ?? []);

const MUTATIONS: Mutation[] = [
  ['1: a square fact is not exact', { id: 'm1', goal: 'root', given: { N: 484 } }, (s) => {
    const l = line(s, /^20 × 20 = 400$/);
    l.tokens![4].text = '410';
    l.text = '20 × 20 = 410';
  }, /not true/],
  ['2: a strip holds the wrong product', { id: 'm2', goal: 'square', given: { n: 14 } }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'label')! as { text: string };
    op.text = '150';
  }, /strip 0 holds 140, not 150/],
  ['2: the parts do not add up to the side', { id: 'm2b', goal: 'square', given: { n: 34 } }, (s) => {
    const p = s.pictures.find((x) => x.kind === 'strips')! as { parts: number[] };
    p.parts = [30, 5];
  }, /parts do not add up/],
  ['3: a round-up of 4', { id: 'm3', goal: 'square', given: { n: 39 }, methods: { 39: { kind: 'roundUp', m: 1 } } }, (s) => {
    const p = s.pictures.find((x) => x.kind === 'strips')! as { roundUp: number };
    p.roundUp = 4;
  }, /round-up of more than 3/],
  ['4: a tile count that is not side × side', { id: 'm4', goal: 'square', given: { n: 7 } }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'count')! as { text: string };
    op.text = '48';
  }, /count 48 is not the tiles/],
  ['4: tiles above 12 on a side', { id: 'm4b', goal: 'square', given: { n: 12 } }, (s) => {
    const p = s.pictures.find((x) => x.kind === 'tiles')! as { side: number };
    p.side = 13;
  }, /tiles only up to 12/],
  ['5: a root that is not the root', { id: 'm5', goal: 'root', given: { N: 484 } }, (s) => {
    s.expect.value = 28;
  }, /answer is 22, not 28/],
  ['6: a fence that is not a tens square', { id: 'm6', goal: 'root', given: { N: 484 } }, (s) => {
    const f = s.pictures.find((x) => x.kind === 'fence')! as { marks: Array<{ id: string; side: number; square: number }> };
    const fb = f.marks.find((m) => m.id === 'fb')!;
    fb.side = 25;
    fb.square = 625;
  }, /rule 6/],
  ['7: a last-digit card missing a digit', { id: 'm7', goal: 'root', given: { N: 484 } }, (s) => {
    const d = s.pictures.find((x) => x.kind === 'digits')! as { rows: unknown[] };
    d.rows = d.rows.slice(0, 1);
  }, /every digit whose square ends in 4/],
  ['8: a walk that skips a square', { id: 'm8', goal: 'root', given: { N: 81 } }, (s) => {
    const g = s.pictures.find((x) => x.kind === 'grow')! as { from: number };
    g.from = 7;
  }, /rule 8|grow the side by 1/],
  ['9: a neighbour square that is not next door', { id: 'm9', goal: 'nearest', given: { N: 386, add: false } }, (s) => {
    const f = s.pictures.find((x) => x.kind === 'fence')! as { marks: Array<{ role: string; side: number; square: number }> };
    const o = f.marks.find((m) => m.role === 'neighbour')!;
    o.side = 21;
    o.square = 441;
  }, /rule 9: the neighbours are not next door/],
  ['9: a hop that is not the gap', { id: 'm9b', goal: 'nearest', given: { N: 386, add: false } }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'hop')! as { label: string };
    op.label = '24';
  }, /the hop is 25, not 24/],
  ['10: a boundary square with the wrong number of digits', { id: 'm10', goal: 'boundary', given: { N: 1000, digits: 4, greatest: false } }, (s) => {
    s.given.digits = 3;
  }, /answer is|rule 10/],
  ['11: grown pieces that do not make the gap', { id: 'm11', goal: 'grow', how: 'border', given: { n: 14, S: 196 } }, (s) => {
    const g = s.pictures.find((x) => x.kind === 'grow')! as { to: number };
    g.to = 17;
  }, /border grows the side by 2|rule 11/],
  ['12: the gap backwards with an even gap', { id: 'm12', goal: 'grow', how: 'gap', given: { g: 39, bigger: false } }, (s) => {
    s.given.g = 41;
  }, /answer is|rule 12/],
  ['13: an option verdict that is not true', { id: 'm13', goal: 'which', given: { options: [554, 289, 111, 69], not: false }, settle: [
    { option: 3, as: 'gap', k: 8 }, { option: 2, as: 'gap', k: 10 }, { option: 1, as: 'lands', r: 17, work: true }, { option: 0, as: 'gap', k: 23 },
  ] }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'verdict' && o.as === 'gap')! as { as: string };
    op.as = 'lands';
  }, /is not a square/],
  ['13: a last-digit knock-out on a digit squares can end in', { id: 'm13b', goal: 'which', given: { options: [1440, 1028, 616, 729], not: false }, settle: [
    { option: 0, as: 'lastDigit' }, { option: 1, as: 'lastDigit' }, { option: 2, as: 'gap', k: 24 }, { option: 3, as: 'lands', r: 27, work: true },
  ] }, (s) => {
    s.given.options = [1441, 1028, 616, 729];
    (s.pictures.find((p) => p.kind === 'options') as { values: number[] }).values = [1441, 1028, 616, 729];
  }, /last digit does not settle it/],
  ['14: a root equation whose root is not b − a', { id: 'm14', goal: 'rootEquation', given: { a: 10, b: 22 } }, (s) => {
    s.given.b = 23;
  }, /answer is|rule 14/],
  ['4b: a block count that is not tens × tens', { id: 'm4c', goal: 'square', given: { n: 30 } }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'count')! as { text: string };
    op.text = '8';
  }, /count 8 is not the blocks'/],
  ['4b: blocks counted before every row is there', { id: 'm4d', goal: 'square', given: { n: 30 } }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'fill')! as { rows: number };
    op.rows = 2;
  }, /counted before they are all there/],
  ['4b: a row of blocks that is not there', { id: 'm4e', goal: 'square', given: { n: 30 } }, (s) => {
    const op = stageOps(s).find((o) => o.op === 'fill')! as { rows: number };
    op.rows = 4;
  }, /fills rows of blocks that are not there/],
  ['4b: blocks of 100 for a side that is not 20 to 90', { id: 'm4f', goal: 'square', given: { n: 30 } }, (s) => {
    const p = s.pictures.find((x) => x.kind === 'blocks')! as { side: number };
    p.side = 35;
  }, /blocks of 10 only for a tens square/],
  ['6b: tens-root blocks that are not the number', { id: 'm6b', goal: 'root', given: { N: 900 } }, (s) => {
    const p = s.pictures.find((x) => x.kind === 'blocks')! as { side: number };
    p.side = 40;
  }, /rule 6b/],
  ['10b: a digit puzzle whose square uses other digits', { id: 'm10b', goal: 'boundary', given: { N: 1000, digits: 4, greatest: false, uses: [2, 4, 0, 1] } }, (s) => {
    s.given.uses = [2, 4, 0, 3];
  }, /rule 10b/],
  ['10c: a target that is not the greatest square with so many digits', { id: 'm10c', goal: 'nearest', given: { N: 1015, add: false, digits: 3 } }, (s) => {
    s.given.digits = 4;
  }, /rule 10c/],
  ['13b: a last-two-digits knock-out on a number ending in 25', { id: 'm13c', goal: 'which', given: { options: [4628, 5665, 6241, 4003], not: false }, settle: [
    { option: 0, as: 'lastDigit' }, { option: 1, as: 'lastTwo' }, { option: 2, as: 'lands', r: 79 }, { option: 3, as: 'lastDigit' },
  ] }, (s) => {
    // 3625 ends in 25 and is not a square either, so the answer stands; only the reason fails.
    s.given.options = [4628, 3625, 6241, 4003];
    (s.pictures.find((p) => p.kind === 'options') as { values: number[] }).values = [4628, 3625, 6241, 4003];
  }, /3625's last two digits do not settle it/],
  ['15b: two squares drawn that are not the two sides', { id: 'm15b', goal: 'twoSquares', given: { n: 15, m: 9, minus: true } }, (s) => {
    s.given.m = 10;
  }, /rule 15b/],
  ['15b: a two-squares answer that is not the difference', { id: 'm15d', goal: 'twoSquares', given: { n: 15, m: 9, minus: true } }, (s) => {
    s.expect.value = 145;
  }, /answer is 144, not 145/],
  ['15c: a square the question gives that is not drawn', { id: 'm15c', goal: 'rootOfSum', given: { n: 15, k: 64 } }, (s) => {
    // 64 + 6 × 6 = 100 is still a square, but no square of side 6 is on the board.
    s.given.n = 6;
  }, /rule 15c/],
  ['15c: a number from a sum of squares that is not its root', { id: 'm15e', goal: 'rootOfSum', given: { n: 3, m: 4 } }, (s) => {
    s.expect.value = 6;
  }, /answer is 5, not 6/],
  ['16: the answer not ringed', { id: 'm16', goal: 'square', given: { n: 14 } }, (s) => {
    for (const f of frames(s)) delete f.ringRow;
  }, /not ringed/],
  ['18: a number from nothing', { id: 'm18', goal: 'square', given: { n: 14 } }, (s) => {
    const f = s.lines.find((l) => l.kind === 'result')!.frames[0];
    f.from = { ...f.from, v: ['L99:v'] };
  }, /comes from nothing/],
  ['18: a copy that is not the number it copies', { id: 'm18b', goal: 'root', given: { N: 484 } }, (s) => {
    const f = s.lines.find((l) => l.kind === 'result')!.frames[0];
    f.from = { ...f.from, N: ['m:p0.fa.square'] };
  }, /is a copy of 400/],
  ['19: a pin outside its marks', { id: 'm19', goal: 'nearest', given: { N: 386, add: false } }, (s) => {
    const f = s.pictures.find((x) => x.kind === 'fence')! as { pin: number };
    f.pin = 420;
  }, /pin does not sit between|pin is not the number/],
  ['21: a number that is not whole', { id: 'm21', goal: 'square', given: { n: 14 } }, (s) => {
    s.given.n = 14.5;
  }, /not a whole number/],
  ['shared: a symbol in a spoken line', { id: 'ms1', goal: 'square', given: { n: 14 } }, (s) => {
    frames(s)[1].say = '14 × 14 is 196.';
  }, /symbol in a spoken line/],
  ['shared: a word a child must never hear', { id: 'ms2', goal: 'square', given: { n: 14 } }, (s) => {
    frames(s)[1].say = 'That would be wrong.';
  }, /forbidden word/],
  ['shared: no tick on the check', { id: 'ms3', goal: 'square', given: { n: 14 } }, (s) => {
    for (const f of frames(s)) delete f.tick;
  }, /not ticked/],
  ['shared: a token shown twice', { id: 'ms4', goal: 'square', given: { n: 14 } }, (s) => {
    const l = s.lines.find((x) => x.kind === 'result')!;
    l.frames.push({ say: 'Again.', show: [l.tokens![0].id], from: { [l.tokens![0].id]: l.frames[0].from![l.tokens![0].id] } });
  }, /shown twice/],
];

describe('square and root truth rules: every rule bites', () => {
  for (const [name, input, mutate, problem] of MUTATIONS) {
    it(name, () => {
      const s = clone(made(input));
      mutate(s);
      const found = squareProblems(s);
      expect(found.length, name).toBeGreaterThan(0);
      expect(found.join(' | ')).toMatch(problem);
    });
  }

  it('20: a wider strip is never drawn narrower, and none is too thin', () => {
    for (const parts of [[10, 4], [100, 20, 5], [90, 9], [20, 2], [99, 1], [10, 1]]) {
      for (const width of [150, 220, 300]) {
        const w = stripWidths(parts, width);
        expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(width, 6);
        for (let i = 0; i < parts.length; i++) {
          expect(w[i]).toBeGreaterThanOrEqual(16);
          for (let j = 0; j < parts.length; j++) if (parts[i] > parts[j]) expect(w[i]).toBeGreaterThanOrEqual(w[j]);
        }
      }
    }
  });
});

// ── The board before the expressions board moves nothing outside its chapter ──

function lessonWith(boards: ReadonlyArray<BoardLogic>, node: string, id: string, beats: TeachBeat[], key: string): string | null {
  for (const b of boards) {
    if (!b.nodes.has(node)) continue;
    const lesson = b.fromLesson(id, beats, key, node);
    if (!lesson || b.problems(lesson.scene).length > 0) continue;
    return b.board;
  }
  return null;
}

describe('the squares board in BOARDS', () => {
  it('sits before the expressions board and serves only gr5_squares', () => {
    const names = BOARDS.map((b) => b.board);
    expect(names).toContain('squares');
    expect(names.indexOf('squares')).toBeLessThan(names.indexOf('expr'));
    expect(Array.from(squaresLogic.nodes)).toEqual(['gr5_squares']);
    expect(Array.from(SQUARE_NODES)).toEqual(['gr5_squares']);
  });

  it('no question outside gr5_squares changes board, and none moves from the expressions board', () => {
    const without = BOARDS.filter((b) => b !== squaresLogic);
    const changed: string[] = [];
    const fromExpr: string[] = [];
    for (const file of readdirSync(BANK_DIR).filter((f) => f.endsWith('.json'))) {
      const node = file.replace(/\.json$/, '');
      for (const q of bank(node)) {
        const lesson = LESSONS[q.id];
        if (!lesson) continue;
        const a = lessonWith(BOARDS, node, q.id, lesson.beats, correctText(q));
        const b = lessonWith(without, node, q.id, lesson.beats, correctText(q));
        if (a === b) continue;
        changed.push(`${node}:${q.id}`);
        if (b === 'expr') fromExpr.push(q.id);
      }
    }
    expect(changed.length).toBeGreaterThan(0);
    expect(changed.filter((c) => !c.startsWith('gr5_squares:'))).toEqual([]);
    // The expressions board serves no gr5_squares question today, so nothing moves from it.
    expect(fromExpr).toEqual([]);
  }, 120000);

  it('shows its gallery samples', () => {
    for (const id of squaresLogic.samples) {
      const q = QUESTIONS.find((x) => x.id === id)!;
      expect(q, id).toBeTruthy();
      expect(squaresFromLesson(id, LESSONS[id].beats, correctText(q)), id).not.toBeNull();
    }
  });
});
