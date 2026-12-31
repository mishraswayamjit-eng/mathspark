/**
 * Prime rows: the factor board's scene for the HCF or LCM of three or four numbers (and of
 * two numbers too big for the Venn). Shapes, refusals, one mutation test for every truth
 * rule (each must make rowsProblems speak up), the bank-wide run over the factor topics,
 * the layout, and an independent check of every newly served lesson that shares no code
 * with the board (its own Euclid, its own factorising, its own reading of the lines).
 */

import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { livingLessonFor } from '@/lib/living/registry';
import { buildRowsScene, whyNotRows, type RowsSceneInput } from '@/lib/living/factors/rowsBuild';
import { rowsProblems } from '@/lib/living/factors/rowsChecks';
import { rowsFromLesson } from '@/lib/living/factors/rowsFromLesson';
import { headWidth, rowsLayout, rowsRowWidth, LABEL_FONT, ROWS_FIT_MAX, ROWS_W } from '@/lib/living/factors/rowsLayout';
import type { RowsScene } from '@/lib/living/factors/rowsTypes';
import { factorLogic } from '@/lib/living/factors/logic';

const clone = (s: RowsScene): RowsScene => JSON.parse(JSON.stringify(s)) as RowsScene;

function must(input: RowsSceneInput): RowsScene {
  const scene = buildRowsScene(input);
  if (!scene) throw new Error(whyNotRows(input) ?? 'no scene');
  return scene;
}

// ── Independent arithmetic: shares nothing with the board ──────────────────────

function iGcd(a: number, b: number): number {
  let x = a;
  let y = b;
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}
const iHcf = (ns: number[]): number => ns.reduce((a, b) => iGcd(a, b));
const iLcm = (ns: number[]): number => ns.reduce((a, b) => (a / iGcd(a, b)) * b);
function iPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}
/** Numbers written in a piece of text: "₹1,200" → 1200. */
const iNumbers = (s: string): number[] => (s.match(/\d[\d,]*/g) ?? []).map((x) => Number(x.replace(/,/g, '')));
/** "2 × 2 × 3 = 12" or "60 × 3 = 180": true? (Other lines are not products.) */
function iProductTrue(text: string): boolean | null {
  const m = /^(\d+(?: × \d+)+) = (\d+)$/.exec(text);
  if (!m) return null;
  return m[1].split(' × ').reduce((p, x) => p * Number(x), 1) === Number(m[2]);
}

// ── Shapes ──────────────────────────────────────────────────────────────────────

const SHAPES: Array<[string, RowsSceneInput, number]> = [
  ['HCF of three numbers', { id: 's1', want: 'hcf', numbers: [180, 240, 300] }, 60],
  ['LCM of three numbers', { id: 's2', want: 'lcm', numbers: [6, 8, 9] }, 72],
  ['LCM of four numbers', { id: 's3', want: 'lcm', numbers: [12, 15, 20, 54] }, 540],
  ['HCF of two numbers too big for the Venn', { id: 's4', want: 'hcf', numbers: [360, 504] }, 72],
  ['HCF that is one prime (no answer line)', { id: 's5', want: 'hcf', numbers: [10, 15, 25] }, 5],
  ['HCF small enough to predict', { id: 's6', want: 'hcf', numbers: [12, 18, 30] }, 6],
  ['HCF with a prime one number lacks', { id: 's7', want: 'hcf', numbers: [54, 288, 360] }, 18],
];

describe('prime rows: shapes', () => {
  for (const [name, input, value] of SHAPES) {
    it(`${name}: ${input.want.toUpperCase()} of ${input.numbers.join(', ')} = ${value}`, () => {
      const scene = must(input);
      expect(scene.expect.value).toBe(value);
      expect(value).toBe(input.want === 'hcf' ? iHcf(input.numbers) : iLcm(input.numbers));
      expect(rowsProblems(scene)).toEqual([]);
      expect(factorLogic.problems(scene)).toEqual([]);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
      for (const line of scene.lines) if (line.text) expect(iProductTrue(line.text) ?? true).toBe(true);
    });
  }

  it('leaves out the answer line when one prime makes the HCF', () => {
    const scene = must({ id: 's5', want: 'hcf', numbers: [10, 15, 25] });
    expect(scene.lines.some((l) => l.kind === 'product')).toBe(false);
    expect(scene.lines.find((l) => l.kind === 'result')?.text).toBe('HCF = 5');
  });

  it('asks for a prediction when the answer line is short', () => {
    const scene = must({ id: 's6', want: 'hcf', numbers: [12, 18, 30] });
    const product = scene.lines.find((l) => l.kind === 'product');
    expect(product?.frames.some((f) => f.ask?.choices[f.ask.answer] === '6')).toBe(true);
  });
});

describe('prime rows: refusals', () => {
  const REFUSE: Array<[string, RowsSceneInput]> = [
    ['an HCF of 1', { id: 'r1', want: 'hcf', numbers: [8, 9, 25] }],
    ['one number', { id: 'r2', want: 'hcf', numbers: [12] }],
    ['five numbers', { id: 'r3', want: 'lcm', numbers: [2, 3, 4, 5, 6] }],
    ['a repeated number', { id: 'r4', want: 'lcm', numbers: [12, 12, 18] }],
    ['more slots than a row holds', { id: 'r5', want: 'lcm', numbers: [1024, 3, 5] }],
    ['a split by a prime above 13', { id: 'r6', want: 'hcf', numbers: [17 * 19, 17 * 23, 17 * 29] }],
    ['the lesson\'s primes disagree', { id: 'r7', want: 'hcf', numbers: [12, 18, 30], lessonPrimes: { 12: [2, 3, 3] } }],
  ];
  for (const [why, input] of REFUSE) {
    it(`refuses ${why}`, () => {
      expect(buildRowsScene(input)).toBeNull();
      expect(whyNotRows(input)).not.toBeNull();
    });
  }
});

// ── Mutation tests: every rule bites ─────────────────────────────────────────────

const HCF = must({ id: 'm-h', want: 'hcf', numbers: [180, 240, 300] });
const LCM = must({ id: 'm-l', want: 'lcm', numbers: [6, 8, 9] });
const PREDICT = must({ id: 'm-p', want: 'hcf', numbers: [12, 18, 30] });

const lineOf = (s: RowsScene, kind: string, k = 0) => s.lines.filter((l) => l.kind === kind)[k];
const setToken = (s: RowsScene, kind: string, id: string, text: string, k = 0) => {
  const line = lineOf(s, kind, k);
  const t = line.tokens!.find((x) => x.id === id)!;
  t.text = text;
  line.text = line.tokens!.map((x) => x.text).join(' ');
};

const MUTATIONS: Array<[string, RowsScene, (s: RowsScene) => void, string]> = [
  // R1 numbers and what they come to
  ['R1 an HCF that is not the numbers\'', HCF, (s) => { s.expect.hcf = 30; }, 'the HCF is 60'],
  ['R1 an LCM that is not the numbers\'', LCM, (s) => { s.expect.lcm = 144; }, 'the LCM is 72'],
  ['R1 a value that is not what is asked', HCF, (s) => { s.expect.value = s.expect.lcm; }, 'value is not what it finds'],
  ['R1 a repeated number', HCF, (s) => { s.numbers[2] = 180; }, 'two to four different'],
  // R2 line order
  ['R2 the share line before a number line', HCF, (s) => { [s.lines[2], s.lines[3]] = [s.lines[3], s.lines[2]]; }, 'should break number 2'],
  ['R2 no checks', HCF, (s) => { s.lines = s.lines.filter((l) => l.kind !== 'check'); }, 'no check'],
  // R3 columns
  ['R3 a column with too few slots', HCF, (s) => { s.columns[0].slots = 3; s.columns[1].first = 3; s.columns[2].first = 5; }, 'has 3 slots, not 4'],
  ['R3 columns out of order', HCF, (s) => { [s.columns[0].prime, s.columns[1].prime] = [s.columns[1].prime, s.columns[0].prime]; }, 'not the primes of the numbers'],
  // R4 tiles
  ['R4 a tile that is not a factor', HCF, (s) => { s.tiles.find((t) => t.id === 't0_5')!.value = 5; }, 'not its prime factors'],
  ['R4 a tile that leaves a gap on its left', HCF, (s) => { s.tiles.find((t) => t.id === 't0_1')!.slot = 2; }, 'does not fill its column from the left'],
  // R5 snaps
  ['R5 tiles landing out of order', HCF, (s) => { s.lines[0].frames[1].snap!.reverse(); }, 'does not land exactly its own tiles'],
  ['R5 tiles landing before the labels', HCF, (s) => { delete s.lines[0].frames[0].numbers; }, 'tiles land before the number is up'],
  // R6 share
  ['R6 an HCF sharing four 2s', HCF, (s) => { lineOf(s, 'share').frames[0].pick!.push('t1_2'); }, 'in the 2 column, not'],
  ['R6 an LCM taking the 2s of the wrong row', LCM, (s) => { lineOf(s, 'share').frames[0].pick = ['t0_0']; }, 'in the 2 column, not'],
  ['R6 a column with no move', HCF, (s) => { lineOf(s, 'share').frames.pop(); }, 'not one share move per column'],
  ['R6 a move about the wrong column', HCF, (s) => { lineOf(s, 'share').frames[1].lift = ['col:2']; }, 'is not about the 3 column'],
  // R7 the answer
  ['R7 a factor that is no picked slot', HCF, (s) => { setToken(s, 'product', 'f2', '5'); }, 'not a copy of one picked slot'],
  ['R7 a factor copied from one row only', HCF, (s) => { lineOf(s, 'product').frames[0].from!.f0 = ['t:t0_0']; }, 'not a copy of one picked slot'],
  ['R7 an answer line that comes to something else', HCF, (s) => { setToken(s, 'product', 'v', '120'); }, 'does not come to 60'],
  ['R7 a result that is not the value', HCF, (s) => { setToken(s, 'result', 'v', '30'); }, 'the result is not "HCF = 60"'],
  ['R7 a result that is not ringed', HCF, (s) => { delete lineOf(s, 'result').frames[0].ringRow; }, 'not ringed'],
  // R8 checks
  ['R8 a check that is not true', HCF, (s) => { setToken(s, 'check', 'q', '4'); }, 'not true'],
  ['R8 a check made of the wrong tiles', HCF, (s) => { lineOf(s, 'check').frames[0].from!.q = ['t:t0_4']; }, 'not made of the right tiles'],
  ['R8 a check that is not ticked', HCF, (s) => { delete lineOf(s, 'check').frames[0].tick; }, 'not ticked'],
  ['R8 a number checked twice', HCF, (s) => { lineOf(s, 'check', 1).of = 0; }, 'checked twice'],
  ['R8 an LCM check that starts from another number', LCM, (s) => { lineOf(s, 'check').frames[0].from!.n = ['num:1']; }, 'does not start from 6'],
  // R9 sources, turns and words
  ['R9 a number from nothing', HCF, (s) => { lineOf(s, 'check').frames[0].from!.q = ['t:nowhere']; }, 'comes from nothing'],
  ['R9 a token shown twice', HCF, (s) => { lineOf(s, 'product').frames[1].show!.push('f0'); }, 'not every token is shown exactly once'],
  ['R9 a working note that is not its tiles', LCM, (s) => { lineOf(s, 'check').frames[0].notes![0].text = '2 × 3'; }, 'is not what it is built from'],
  ['R9 a turn whose right choice the board does not do', HCF, (s) => { lineOf(s, 'share').frames[0].ask!.answer = 1; }, 'right choice is not "two 2s"'],
  ['R9 a prediction whose right choice is not the answer', PREDICT, (s) => {
    const f = lineOf(s, 'product').frames.find((x) => x.ask)!;
    f.ask!.answer = 1 - f.ask!.answer;
  }, 'prediction\'s right choice is not 6'],
  ['R9 more than two turns', HCF, (s) => {
    const ask = lineOf(s, 'share').frames[0].ask!;
    lineOf(s, 'share').frames[1].ask = { ...ask };
    lineOf(s, 'share').frames[2].ask = { ...ask };
  }, 'more than two turns'],
  ['R9 a word we never say', HCF, (s) => { s.lines[0].frames[1].say += ' That was wrong.'; }, 'forbidden word'],
  ['R9 a symbol in speech', HCF, (s) => { s.lines[0].frames[1].say = '180 is 2 × 2 × 3 × 3 × 5.'; }, 'symbol in a spoken line'],
];

describe('prime rows: every truth rule bites', () => {
  it('the unmutated scenes pass', () => {
    for (const s of [HCF, LCM, PREDICT]) expect(rowsProblems(s)).toEqual([]);
  });
  for (const [name, base, mutate, says] of MUTATIONS) {
    it(name, () => {
      const s = clone(base);
      mutate(s);
      const problems = rowsProblems(s);
      expect(problems.length).toBeGreaterThan(0);
      expect(problems.some((p) => p.includes(says)), `expected "${says}" in ${JSON.stringify(problems)}`).toBe(true);
    });
  }
});

// ── Lessons ──────────────────────────────────────────────────────────────────────

describe('prime rows: from a lesson', () => {
  const lesson = (answerFirst: boolean): TeachBeat[] => {
    const goal: TeachBeat = { say: 'Find the HCF.', board: [{ op: 'write', id: 'g', text: 'HCF of 12, 18 and 30', label: true }] };
    const work: TeachBeat = {
      say: 'Write each as primes.',
      board: [
        { op: 'write', id: 'a', text: '12 = 2 × 2 × 3' },
        { op: 'write', id: 'b', text: '18 = 2 × 3 × 3' },
        { op: 'write', id: 'c', text: '30 = 2 × 3 × 5' },
      ],
    };
    const value: TeachBeat = { say: 'They share a 2 and a 3.', board: [{ op: 'write', id: 'v', text: '2 × 3 = 6' }] };
    const answer: TeachBeat = { say: 'So the HCF is 6.', board: [{ op: 'write', id: 'r', text: 'HCF = 6', tone: 'answer' }] };
    return answerFirst ? [goal, answer, work, value] : [goal, work, value, answer];
  };

  it('ends on the keyed answer when the lesson answers where it writes the value', () => {
    const living = rowsFromLesson('t1', lesson(false), '6');
    expect(living).not.toBeNull();
    expect(living!.scene.numbers).toEqual([12, 18, 30]);
    expect(living!.after).toEqual([]);
  });

  it('hands back to the lesson when the keyed answer is something else', () => {
    const living = rowsFromLesson('t2', lesson(false), '5 bags');
    expect(living).not.toBeNull();
    expect(living!.after.length).toBeGreaterThan(0);
  });

  it('keeps out a lesson that answers before its working', () => {
    expect(rowsFromLesson('t3', lesson(true), '6')).toBeNull();
  });

  it('keeps out a lesson whose prime line is not what the number is', () => {
    const beats = lesson(false);
    (beats[1].board![1] as { text: string }).text = '18 = 2 × 2 × 3';
    expect(rowsFromLesson('t4', beats, '6')).toBeNull();
  });
});

// ── Bank-wide, and the independent check of everything newly served ──────────────

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const FIXTURE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingFactorsServed.json'), 'utf8')) as Record<string, string>;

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
  for (const topic of ['gr5_hcflcm', 'gr5_divisibility']) {
    const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic}.json`);
    if (!existsSync(file)) continue;
    for (const row of JSON.parse(readFileSync(file, 'utf8')) as BankRow[]) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const living = livingLessonFor(row.node ?? topic, row.id, lesson.beats, keyedText(row));
      if (living && living.scene.board === 'factors') out.push({ id: row.id, row, beats: lesson.beats, living });
    }
  }
  return out;
}

const SERVED = servedNow();
// The multiples strip and the sieve came later, with their own tests (livingFactorsDiv.test.ts).
// Mixed round three adds one digits scene (the most friends, from factor pairs), checked on its
// own in livingMixed3.test.ts; it is not a tree or prime-rows lesson, so it is left out here.
const MIXED3_DIGITS = new Set(['AIGEN_grade5_c2bc13fb-2c18-4a24-8b13-564560d9871e']);
const NEW = SERVED.filter((s) => !(s.id in FIXTURE) && !MIXED3_DIGITS.has(s.id) && !['strip', 'sieve'].includes((s.living.scene as unknown as { goal: string }).goal));
const ROWS = SERVED.filter((s) => (s.living.scene as unknown as { goal: string }).goal === 'rows');

/** Served after the extension (rows, plus two lessons the tree adapter now reads). */
const NEWLY_SERVED = [
  'AIGEN_grade5_1b506846-4427-43ea-93ba-3a664ec058c6', 'AIGEN_grade5_2605ab64-a870-4913-8c5e-e642fc7f9564',
  'AIGEN_grade5_2bf0cff9-62cd-4dfa-95b7-6f05c14318ec', 'AIGEN_grade5_2ccb0c11-4b20-498c-88af-20bec72811ac',
  'AIGEN_grade5_37cb2537-7c1d-4219-961c-305b6967a546', 'AIGEN_grade5_46f701fd-a664-4332-9c43-aa8526e95db7',
  'AIGEN_grade5_501ac709-215f-4dd2-9ed9-3c42770cf2d3', 'AIGEN_grade5_5ba10b20-1546-4183-a2c5-2d5847b4866d',
  'AIGEN_grade5_62cc9692-8214-46b1-9783-8f4dc69c30cc', 'AIGEN_grade5_6db9284a-f51e-4201-b3a8-4828153f6100',
  'AIGEN_grade5_7d9ce17b-bd6a-4b2c-8dda-69c558aa923c', 'AIGEN_grade5_879964f3-19f6-4646-8752-8302e1adbf64',
  'AIGEN_grade5_b57f52e4-8858-4ada-9f01-9534a10f66ce',
  'EXT_G5_FP_2016_011', 'EXT_G5_FP_2017_027', 'EXT_G5_FP_2018_024', 'EXT_G5_FP_2019_017',
  'EXT_G5_FP_2021_039', 'EXT_G5_WS_B6_004', 'EXT_G5_WS_B6_005', 'EXT_G5_WS_B6_008',
];

describe('prime rows: every bank lesson it serves', () => {
  it('serves the newly served lessons, and only those, on top of the pinned ones', () => {
    // eslint-disable-next-line no-console
    console.log('factor board newly served', NEW.length, JSON.stringify(NEW.map((s) => s.id)));
    expect(NEW.map((s) => s.id).sort()).toEqual([...NEWLY_SERVED].sort());
  });

  for (const s of ROWS) {
    const scene = s.living.scene as unknown as RowsScene;
    it(`${s.id}: ${scene.want.toUpperCase()} of ${scene.numbers.join(', ')}`, () => {
      expect(rowsProblems(scene)).toEqual([]);
      expect(s.living.intro).toEqual(s.beats.slice(0, s.living.intro.length));
      const plan = livingPlan(s.living);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }

  it('the independent check agrees with every newly served lesson', () => {
    for (const s of NEW) {
      const scene = s.living.scene as unknown as { goal: string; want?: string; numbers: number[]; expect: { hcf: number; lcm: number; value: number } };
      const where = s.id;
      // The numbers are the lesson's own: every one is written in it.
      const lessonText = s.beats.flatMap((b) => [b.say, ...(b.board ?? []).map((op) => ('text' in op ? String(op.text) : ''))]).join(' ');
      for (const n of scene.numbers) expect(iNumbers(lessonText), `${where}: ${n} is in the lesson`).toContain(n);
      // HCF and LCM by our own Euclid.
      expect(scene.expect.hcf, where).toBe(iHcf(scene.numbers));
      expect(scene.expect.lcm, where).toBe(iLcm(scene.numbers));
      const want = scene.goal === 'rows' ? scene.want : scene.goal;
      const value = want === 'hcf' ? iHcf(scene.numbers) : want === 'lcm' ? iLcm(scene.numbers) : NaN;
      if (want === 'hcf' || want === 'lcm') expect(scene.expect.value, where).toBe(value);
      if (scene.goal === 'rows') {
        const rows = s.living.scene as unknown as RowsScene;
        // Each row's tiles are primes that multiply back to its number.
        rows.numbers.forEach((n, i) => {
          const mine = rows.tiles.filter((t) => t.of === i).map((t) => t.value);
          expect(mine.every(iPrime), `${where}: tiles of ${n} are primes`).toBe(true);
          expect(mine.reduce((p, x) => p * x, 1), `${where}: tiles of ${n}`).toBe(n);
        });
        // Every product line written on the board is true, and the result is the value.
        for (const line of rows.lines) if (line.text) expect(iProductTrue(line.text) ?? true, `${where}: ${line.text}`).toBe(true);
        expect(rows.lines.find((l) => l.kind === 'result')?.text, where).toBe(`${want!.toUpperCase()} = ${value}`);
      }
      if (s.living.after.length === 0) {
        // Ends on the scene: the keyed answer is the value.
        expect(iNumbers(keyedText(s.row)), `${where}: keyed answer`).toEqual([scene.expect.value]);
      } else {
        // Hands back: the lesson's own beat it hands back at writes the value.
        const reached = s.beats[s.beats.length - s.living.after.length - 1];
        const written = (reached.board ?? []).flatMap((op) => ('text' in op ? iNumbers(String(op.text)) : []));
        expect(written, `${where}: hands back where the lesson writes ${scene.expect.value}`).toContain(scene.expect.value);
      }
    }
  });
});

// ── Layout ───────────────────────────────────────────────────────────────────────

describe('prime rows: layout', () => {
  const scenes = [...SHAPES.map(([, input]) => must(input)), ...ROWS.map((s) => s.living.scene as unknown as RowsScene)];
  it('fits every scene on the board without overlaps', () => {
    for (const scene of scenes) {
      const L = rowsLayout(scene);
      const where = scene.id;
      // Tiles inside the board, right of the labels, never touching in a row.
      const firstLeft = Math.min(...L.columns.map((c) => c.left));
      for (let i = 0; i < scene.numbers.length; i++) {
        const half = (String(scene.numbers[i]).length * 0.62 * LABEL_FONT) / 2;
        expect(L.labels[i].x + half, `${where}: label ${scene.numbers[i]}`).toBeLessThanOrEqual(firstLeft);
        const xs = scene.tiles.filter((t) => t.of === i).map((t) => L.tiles[t.id].x).sort((a, b) => a - b);
        for (let k = 1; k < xs.length; k++) expect(xs[k] - xs[k - 1], where).toBeGreaterThanOrEqual(L.tile);
      }
      for (const c of L.columns) expect(c.right, where).toBeLessThanOrEqual(ROWS_W);
      // Column headers never meet, and the tile digits stay large.
      for (let k = 1; k < L.columns.length; k++) {
        const a = L.columns[k - 1];
        const b = L.columns[k];
        expect(b.header.x - headWidth(b.label) / 2, where).toBeGreaterThan(a.header.x + headWidth(a.label) / 2);
      }
      expect(L.tileFont1, where).toBeGreaterThanOrEqual(19);
      // Written rows inside the board, and two rows on one line never meet.
      const byY = new Map<number, number[]>();
      for (const [l, y] of Object.entries(L.rows)) byY.set(y, [...(byY.get(y) ?? []), Number(l)]);
      for (const ls of Array.from(byY.values())) {
        // The text is centred on rowX; a check's tick (30 of its width) hangs off its right end.
        const spans = ls.map((l) => {
          const w = rowsRowWidth(scene.lines[l]);
          const tick = scene.lines[l].kind === 'check' ? 30 : 0;
          return [L.rowX[l] - (w - tick) / 2, L.rowX[l] + (w - tick) / 2 + tick];
        }).sort((a, b) => a[0] - b[0]);
        for (const [a, b] of spans) {
          expect(a, where).toBeGreaterThanOrEqual(0);
          expect(b, where).toBeLessThanOrEqual(ROWS_W);
        }
        for (let k = 1; k < spans.length; k++) expect(spans[k][0], where).toBeGreaterThan(spans[k - 1][1]);
      }
      // The tile rows and the result show at once.
      const result = scene.lines.findIndex((l) => l.kind === 'result');
      expect(L.rows[result] + 20, where).toBeLessThanOrEqual(L.fit);
      expect(L.fit, where).toBeLessThanOrEqual(ROWS_FIT_MAX);
    }
  });
});
