import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { numbersIn } from '@/lib/living/lessonParts';
import { buildFactorScene, whyNotFactors } from '@/lib/living/factors/build';
import { factorProblems } from '@/lib/living/factors/checks';
import { factorsFromLesson, FACTOR_NODES } from '@/lib/living/factors/fromLesson';
import { factorBoardAt } from '@/lib/living/factors/state';
import { common, factorise, gcd, lcm, minus, smallestPrime } from '@/lib/living/factors/primes';
import { factorLayout, FIT_MAX, rowWidth } from '@/lib/living/factors/layout';
import type { FactorScene } from '@/lib/living/factors/types';

const clone = (s: FactorScene): FactorScene => JSON.parse(JSON.stringify(s)) as FactorScene;

describe('prime helpers', () => {
  it('split the way every factor tree in the app does', () => {
    expect(factorise(56)).toEqual([2, 2, 2, 7]);
    expect(factorise(48)).toEqual([2, 2, 2, 2, 3]);
    expect(factorise(97)).toEqual([97]);
    expect(smallestPrime(91)).toBe(7);
    expect(gcd(56, 48)).toBe(8);
    expect(lcm(18, 8)).toBe(72);
    expect(common([2, 2, 2, 7], [2, 2, 2, 2, 3])).toEqual([2, 2, 2]);
    expect(minus([2, 2, 2, 2, 3], [2, 2, 2])).toEqual([2, 3]);
  });
});

const SHAPES: Array<[string, 'hcf' | 'lcm', [number, number], number]> = [
  ['HCF, unequal twos', 'hcf', [56, 48], 8],
  ['HCF, one shared prime', 'hcf', [33, 55], 11],
  ['HCF, equal counts', 'hcf', [35, 21], 7],
  ['HCF, one divides the other', 'hcf', [16, 56], 8],
  ['HCF, a prime number', 'hcf', [7, 21], 7],
  ['LCM', 'lcm', [18, 8], 72],
  ['LCM, nothing shared', 'lcm', [20, 7], 140],
  ['LCM, one divides the other', 'lcm', [16, 8], 16],
  ['LCM, big primes left over', 'lcm', [41, 2], 82],
];

describe('factor tree generator: shapes', () => {
  for (const [name, goal, numbers, value] of SHAPES) {
    it(`${name}: ${goal} of ${numbers.join(' and ')} = ${value}`, () => {
      const scene = buildFactorScene({ id: 'shape-' + name, goal, numbers });
      expect(scene, whyNotFactors({ id: 'shape-' + name, goal, numbers }) ?? '').not.toBeNull();
      if (!scene) return;
      expect(scene.expect.value).toBe(value);
      expect(factorProblems(scene)).toEqual([]);
      const asks = scene.lines.flatMap((l) => l.frames).filter((f) => f.ask);
      expect(asks.length).toBeLessThanOrEqual(2);
      expect(cursorsOf(scene).length).toBeLessThan(30);
      // The board ends with every node grown, every chip placed, the answer ringed and a check ticked.
      const cursors = cursorsOf(scene);
      const end = factorBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.grown.size).toBe(scene.nodes.length);
      expect(end.placed.size).toBe(scene.chips.length);
      expect(end.ringRows.size).toBe(1);
      expect(end.ticks.size).toBeGreaterThan(0);
    });
  }

  it('refuses what does not fit a phone or a child', () => {
    expect(buildFactorScene({ id: 'r', goal: 'hcf', numbers: [288, 360] })).toBeNull(); // 7 primes in 288
    expect(buildFactorScene({ id: 'r', goal: 'hcf', numbers: [361, 38] })).toBeNull(); // 361 = 19 × 19
    expect(buildFactorScene({ id: 'r', goal: 'hcf', numbers: [20, 7] })).toBeNull(); // HCF 1
    expect(buildFactorScene({ id: 'r', goal: 'lcm', numbers: [12, 12] })).toBeNull();
    expect(buildFactorScene({ id: 'r', goal: 'lcm', numbers: [1200, 5] })).toBeNull();
    // The lesson's primes must agree with ours.
    expect(buildFactorScene({ id: 'r', goal: 'hcf', numbers: [56, 48], lessonPrimes: { 56: [2, 2, 14] } })).toBeNull();
  });

  it('catches a scene that is not true', () => {
    const scene = buildFactorScene({ id: 'mut', goal: 'hcf', numbers: [56, 48] });
    if (!scene) throw new Error('no scene');
    const wrongSplit = clone(scene);
    wrongSplit.nodes.find((n) => n.id === 'a0p')!.value = 4;
    expect(factorProblems(wrongSplit).length).toBeGreaterThan(0);
    const wrongMiddle = clone(scene);
    wrongMiddle.chips.find((c) => c.region === 'left')!.region = 'both';
    expect(factorProblems(wrongMiddle).length).toBeGreaterThan(0);
    const wrongValue = clone(scene);
    wrongValue.expect.value = 16;
    expect(factorProblems(wrongValue).length).toBeGreaterThan(0);
    const wrongCheck = clone(scene);
    const check = wrongCheck.lines[wrongCheck.lines.length - 1];
    check.tokens![4].text = '49';
    check.text = check.tokens!.map((t) => t.text).join(' ');
    expect(factorProblems(wrongCheck).length).toBeGreaterThan(0);
    const unkind = clone(scene);
    unkind.lines[0].frames[1].say = 'That was wrong.';
    expect(factorProblems(unkind).length).toBeGreaterThan(0);
    const fromNothing = clone(scene);
    delete fromNothing.lines[1].frames[0].from!.p0;
    expect(factorProblems(fromNothing).length).toBeGreaterThan(0);
  });

  it('lays every scene out on a phone without overlaps', () => {
    for (const [name, goal, numbers] of SHAPES) {
      const scene = buildFactorScene({ id: 'shape-' + name, goal, numbers });
      if (!scene) continue;
      const lay = factorLayout(scene);
      const pts = Object.values(lay.nodes);
      for (const p of pts) {
        expect(p.x).toBeGreaterThanOrEqual(14);
        expect(p.x).toBeLessThanOrEqual(lay.width - 14);
      }
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y), name).toBeGreaterThanOrEqual(28);
      }
      const chips = Object.values(lay.chips);
      for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
        expect(Math.hypot(chips[i].x - chips[j].x, chips[i].y - chips[j].y), name).toBeGreaterThanOrEqual(26);
      }
    }
  });
});

interface BankQuestion {
  id: string;
  source?: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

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

/** Questions with a lesson, and the scenes made, per chapter. */
const COVERAGE: Record<string, { lessons: number; made: number }> = {};

for (const node of Array.from(FACTOR_NODES)) {
  describe(`Grade 5 ${node}: every question with a lesson`, () => {
    const questions = bank(`grade5/${node}.json`);
    const tally = { lessons: 0, made: 0 };
    COVERAGE[node] = tally;
    for (const q of questions) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      tally.lessons++;
      const living = factorsFromLesson(q.id, lesson.beats, correctText(q));
      if (!living) continue;
      tally.made++;
      it(q.id + ': ' + living.scene.title, () => {
        expect(factorProblems(living.scene)).toEqual([]);
        expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
        if (living.after.length === 0) {
          // The scene ends on the keyed answer.
          expect(numbersIn(correctText(q))).toEqual([living.scene.expect.value]);
        } else {
          // The lesson's own ending takes over, with its whole board under it.
          expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
          const plan = livingPlan(living);
          expect(opsOf(plan.beats)).toEqual(opsOf(lesson.beats));
        }
        const plan = livingPlan(living);
        for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
      });
    }
    it('counts its scenes', () => {
      expect(tally.made).toBeLessThanOrEqual(tally.lessons);
    });
  });
}

describe('factor tree coverage', () => {
  it('covers the two-number HCF and LCM questions', () => {
    // eslint-disable-next-line no-console
    console.log('factor tree coverage', JSON.stringify(COVERAGE));
    // 263 questions. The rest are three numbers, the HCF × LCM rule, counting multiples in a
    // range, digit puzzles, and one lesson that teaches a shortcut instead of primes.
    // 263 and 223 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(COVERAGE.gr5_hcflcm.lessons).toBe(172);
    expect(COVERAGE.gr5_hcflcm.made).toBeGreaterThanOrEqual(134);
  });

  it('keeps out a lesson that answers before its working, and other methods', () => {
    // "HCF of 513 and 456": the lesson teaches the gap shortcut, not prime factors.
    const id = 'EXT_G5_FP_2019_033';
    const q = bank('grade5/gr5_hcflcm.json').find((x) => x.id === id) as BankQuestion;
    expect(factorsFromLesson(id, LESSONS[id].beats, correctText(q))).toBeNull();
    // A trap: the answer written before any working.
    const beats: TeachBeat[] = [
      { say: 'Find the H C F.', board: [{ op: 'write', id: 'q', text: 'HCF of 56 and 48 = ?', label: true }] },
      { say: 'It is 8.', board: [{ op: 'write', id: 'a', text: 'HCF = 8', label: true, tone: 'answer' }] },
      { say: 'Here is why.', board: [{ op: 'write', id: 'p', text: '56 = 2 × 2 × 2 × 7' }] },
    ];
    expect(factorsFromLesson('trap', beats, '8')).toBeNull();
  });
});

describe('factor tree board on a phone (polish)', () => {
  /** The board's view on a 390px phone, in board units: a 224px stage, 320px wide, at 0.87 scale is 258; a little spare. */
  const PHONE_VIEW = 252;
  const scenes = bank('grade5/gr5_hcflcm.json').flatMap((q) => {
    const lesson = LESSONS[q.id];
    const living = lesson ? factorsFromLesson(q.id, lesson.beats, correctText(q)) : null;
    return living ? [living.scene] : [];
  });

  it('puts two rows on a line only where they fit, never touching', () => {
    // 223 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(scenes.length).toBeGreaterThanOrEqual(134);
    for (const scene of scenes) {
      const lay = factorLayout(scene);
      const spans = scene.lines.flatMap((line, l) => {
        if (!line.tokens || lay.rows[l] === undefined) return [];
        const w = rowWidth(line);
        const x = lay.rowX[l] + (line.kind === 'check' ? 15 : 0);
        return [{ l, y: lay.rows[l], a: x - w / 2, b: x + w / 2 }];
      });
      for (const r of spans) {
        expect(r.a, scene.id).toBeGreaterThanOrEqual(0);
        expect(r.b, scene.id).toBeLessThanOrEqual(lay.width);
      }
      for (let i = 0; i < spans.length; i++) for (let j = i + 1; j < spans.length; j++) {
        const [p, q] = [spans[i], spans[j]];
        if (Math.abs(p.y - q.y) < 30) expect(p.b <= q.a || q.b <= p.a, `${scene.id}: rows ${p.l} and ${q.l}`).toBe(true);
      }
    }
  });

  it('shows both prime lines with the Venn, and nearly always the Venn with every row under it', () => {
    let all = 0;
    for (const scene of scenes) {
      const lay = factorLayout(scene);
      const { left, labels } = lay.venn;
      expect(left.cy + left.ry + 4 - (lay.rows[1] - 16), scene.id).toBeLessThanOrEqual(PHONE_VIEW);
      if (lay.rows[scene.lines.length - 1] + 16 - (labels[0].y - 12) <= PHONE_VIEW) all++;
    }
    // 210 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(all).toBeGreaterThanOrEqual(124);
  });

  it('keeps the circle labels in view at the end on phones from 360 to 480px wide', () => {
    // The board is 224px tall on every phone; its width (the viewport less 70px) grows.
    for (const viewport of [360, 390, 430, 480]) {
      let all = 0;
      for (const scene of scenes) {
        const lay = factorLayout(scene);
        const scale = Math.min(1.3, Math.max(0.6, Math.min((viewport - 70 - 8) / lay.width, 224 / lay.fit)));
        const view = 224 / scale;
        const { left, labels } = lay.venn;
        const end = lay.rows[scene.lines.length - 1] + 16 - (labels[0].y - 12);
        expect(left.cy + left.ry + 4 - (lay.rows[1] - 16), `${scene.id} at ${viewport}px`).toBeLessThanOrEqual(view);
        if (end <= FIT_MAX) {
          expect(end, `${scene.id} at ${viewport}px`).toBeLessThanOrEqual(view);
          all++;
        }
      }
      // 210 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
      expect(all, `${viewport}px`).toBeGreaterThanOrEqual(124);
    }
  });

  it('says why a prime comes out once per run of splits, then keeps it short', () => {
    const scene = buildFactorScene({ id: 'BOOST_EXT_G5_WS_B4_007_07', goal: 'hcf', numbers: [56, 48] });
    if (!scene) throw new Error('no scene');
    const said = scene.lines.flatMap((l) => l.frames.map((f) => f.say));
    expect(said.filter((s) => /is even, so/.test(s)).length).toBe(2);
    // Every split is still said.
    for (const [n, rest] of [[56, 28], [28, 14], [14, 7], [48, 24], [24, 12], [12, 6], [6, 3]]) {
      expect(said.some((s) => s.includes(`${n} is 2 times ${rest}`) || s.includes(`${n} is even too: 2 times ${rest}`)), String(n)).toBe(true);
    }
    const checks = scene.lines.filter((l) => l.kind === 'check').map((l) => l.frames[0].say);
    expect(checks).toEqual([
      "Check: 56's circle is the middle and the 7. 8 times 7 is 56.",
      'And 48: the middle and 2 times 3, so 8 times 6 is 48.',
    ]);
  });
});
