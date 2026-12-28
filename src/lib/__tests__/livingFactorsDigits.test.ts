import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { numbersIn } from '@/lib/living/lessonParts';
import { buildDigitScene, whyNotDigits, type DigitSceneInput } from '@/lib/living/factors/digitBuild';
import { digitProblems } from '@/lib/living/factors/digitChecks';
import { digitsFromLesson } from '@/lib/living/factors/digitFromLesson';
import { digitBoardAt } from '@/lib/living/factors/digitState';
import { digitLayout } from '@/lib/living/factors/digitLayout';
import { factorBoardFromLesson, factorLogic } from '@/lib/living/factors/logic';
import { isDigitScene, type DigitScene } from '@/lib/living/factors/digitTypes';

const clone = (s: DigitScene): DigitScene => JSON.parse(JSON.stringify(s)) as DigitScene;

function must(input: DigitSceneInput): DigitScene {
  const scene = buildDigitScene(input);
  if (!scene) throw new Error(whyNotDigits(input) ?? 'no scene');
  return scene;
}

const WHICH: Array<[number, number[], number]> = [
  [2, [7135, 2468, 991], 2468],
  [3, [4798, 1617, 2440, 2023], 1617],
  [4, [3789, 3988, 1230, 3847], 3988],
  [6, [7190, 1741, 1623, 5574], 5574],
  [8, [7582, 8182, 3248, 4850], 3248],
  [9, [3127, 7830, 4772, 9763], 7830],
  [11, [5753, 9810, 2190, 9906], 5753],
  [11, [35464, 1234], 35464],
  [12, [3596, 1452, 8879, 1799], 1452],
  [18, [1881, 3072, 6666, 3978], 3978],
];

const MISSING: Array<[string, number, 'smallest' | 'largest', number]> = [
  ['7✻✻5', 9, 'smallest', 3],
  ['5✻✻', 3, 'largest', 8],
  ['✻14', 3, 'smallest', 1],
  ['4✻72', 3, 'smallest', 2],
  ['31✻', 9, 'largest', 5],
];

const NUDGE: Array<[[number, number], 'add' | 'take', number, number]> = [
  [[527, 308], 'add', 5, 4],
  [[169, 47], 'take', 5, 3],
  [[97, 238], 'take', 10, 6],
  [[23, 41], 'add', 10, 7],
  [[1234, 5678], 'add', 5, 3],
];

describe('digit-test generator: shapes', () => {
  for (const [divisor, numbers, answer] of WHICH) {
    it(`which of ${numbers.join(', ')} does ${divisor} divide: ${answer}`, () => {
      const scene = must({ id: `which-${divisor}-${numbers[0]}`, mode: 'which', divisor, numbers });
      expect(scene.answer).toBe(answer);
      expect(digitProblems(scene)).toEqual([]);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
      expect(cursorsOf(scene).length).toBeLessThan(30);
      const cursors = cursorsOf(scene);
      const end = digitBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.rows.size).toBe(scene.rows.length);
      expect(Array.from(end.verdicts.values()).filter(Boolean)).toHaveLength(1);
      expect(end.ticks.has('c')).toBe(true);
    });
  }
  for (const [pattern, divisor, pick, answer] of MISSING) {
    it(`${pick} digit for ${pattern} to divide by ${divisor}: ${answer}`, () => {
      const scene = must({ id: `missing-${pattern}`, mode: 'missing', divisor, pattern, pick });
      expect(scene.answer).toBe(answer);
      expect(digitProblems(scene)).toEqual([]);
      const cursors = cursorsOf(scene);
      const end = digitBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.filled.get('n0')).toBe(answer);
      expect(end.ringRows.has('res')).toBe(true);
      expect(end.ticks.has('c')).toBe(true);
    });
  }

  it('keeps a run of tries that miss short, still saying each total', () => {
    const scene = must({ id: 'missing-run', mode: 'missing', divisor: 9, pattern: '7✻✻5', pick: 'smallest' });
    const said = scene.lines.filter((l) => l.kind === 'try').map((l) => l.frames[0].say);
    expect(said[1]).toBe('Try 1: 12 plus 1 plus 1 is 14. That is 9 and 5 more, so not 1.');
    expect(said[2]).toBe('Try 2: 16, which is 9 and 7 more. Not 2 either.');
    expect(said[3]).toBe('Try 3: 12 plus 3 plus 3 is 18.');
  });

  it('says each rule once in a which scene, then shorter lines per number', () => {
    const saysOf = (s: DigitScene) => s.lines.flatMap((l) => l.frames.map((f) => f.say));
    const eighteen = saysOf(must({ id: 'which-18-1881', mode: 'which', divisor: 18, numbers: [1881, 3072, 6666, 3978] }));
    expect(eighteen.filter((t) => t.includes('Now the test for 9')).length).toBe(1);
    expect(eighteen).toContain('Its digits add up to 24.');
    expect(eighteen).toContain('Its digits add up to 27.');
    const twelve = saysOf(must({ id: 'which-12-3596', mode: 'which', divisor: 12, numbers: [3596, 1452, 8879, 1799] }));
    expect(twelve.filter((t) => t.includes('never goes into an odd number')).length).toBe(1);
    expect(twelve).toContain('1799 ends in 9, so it is odd. So 12 doesn\'t divide 1799 exactly.');
    const eleven = saysOf(must({ id: 'which-11-5753', mode: 'which', divisor: 11, numbers: [5753, 9810, 2190, 9906] }));
    expect(eleven.filter((t) => t.startsWith('Add the 1st and 3rd digits')).length).toBe(1);
    expect(eleven.filter((t) => t.includes('not equal, and not 11 apart')).length).toBe(0);
    expect(eleven).toContain('The 1st and 3rd: 9 and 1 make 10.');
    expect(eleven).toContain('10 and 8 are 2 apart. So 11 doesn\'t divide 9810 exactly.');
  });

  for (const [factors, direction, divisor, answer] of NUDGE) {
    it(`${factors.join(' × ')} ${direction} what for ${divisor}: ${answer}`, () => {
      const scene = must({ id: `nudge-${factors.join('x')}`, mode: 'nudge', divisor, factors, direction });
      expect(scene.answer).toBe(answer);
      expect(digitProblems(scene)).toEqual([]);
      const cursors = cursorsOf(scene);
      const end = digitBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.ringRows.has('res')).toBe(true);
      expect(end.ticks.has('c')).toBe(true);
    });
  }

  it('refuses what it cannot teach truthfully', () => {
    expect(buildDigitScene({ id: 'r', mode: 'nudge', divisor: 5, factors: [25, 13], direction: 'add' })).toBeNull(); // ends in 5 already
    expect(buildDigitScene({ id: 'r', mode: 'nudge', divisor: 3, factors: [25, 13], direction: 'add' })).toBeNull(); // no last-digit rule
    expect(buildDigitScene({ id: 'r', mode: 'which', divisor: 7, numbers: [14, 15] })).toBeNull(); // no digit rule
    expect(buildDigitScene({ id: 'r', mode: 'which', divisor: 3, numbers: [12, 15] })).toBeNull(); // two pass
    expect(buildDigitScene({ id: 'r', mode: 'which', divisor: 3, numbers: [13, 16] })).toBeNull(); // none pass
    expect(buildDigitScene({ id: 'r', mode: 'which', divisor: 4, numbers: [1204, 1203] })).toBeNull(); // last two digits "04"
    expect(buildDigitScene({ id: 'r', mode: 'missing', divisor: 11, pattern: '56✻8', pick: 'smallest' })).toBeNull(); // no sum rule
    expect(buildDigitScene({ id: 'r', mode: 'missing', divisor: 9, pattern: '1✻', pick: 'smallest' })).toBeNull(); // too short
  });

  it('catches a scene that is not true', () => {
    const scene = must({ id: 'mut', mode: 'which', divisor: 12, numbers: [3596, 1452, 8879, 1799] });
    const sumRow = (s: DigitScene) => s.rows.find((r) => r.id === 's0')!;
    const retext = (s: DigitScene) => s.rows.forEach((r) => { r.text = r.tokens.map((t) => t.text).join(' '); });

    const wrongSum = clone(scene);
    sumRow(wrongSum).tokens[sumRow(wrongSum).tokens.length - 1].text = '24';
    retext(wrongSum);
    expect(digitProblems(wrongSum).length).toBeGreaterThan(0);

    const wrongDigit = clone(scene);
    sumRow(wrongDigit).tokens[0].text = '4';
    retext(wrongDigit);
    expect(digitProblems(wrongDigit).length).toBeGreaterThan(0);

    const wrongRemainder = clone(scene);
    const fact = wrongRemainder.rows.find((r) => r.id === 'f0')!;
    fact.tokens[fact.tokens.length - 1].text = '1';
    retext(wrongRemainder);
    expect(digitProblems(wrongRemainder).length).toBeGreaterThan(0);

    const wrongVerdict = clone(scene);
    wrongVerdict.lines[0].frames.find((f) => f.verdict)!.verdict!.pass = true;
    expect(digitProblems(wrongVerdict).length).toBeGreaterThan(0);

    const wrongAnswer = clone(scene);
    wrongAnswer.answer = 3596;
    expect(digitProblems(wrongAnswer).length).toBeGreaterThan(0);

    const wrongRule = clone(scene);
    wrongRule.divisor = 6; // the rows test 4 and 3, not 2 and 3
    expect(digitProblems(wrongRule).length).toBeGreaterThan(0);

    const wrongCheck = clone(scene);
    const c = wrongCheck.rows.find((r) => r.kind === 'check')!;
    c.tokens[4].text = '120';
    retext(wrongCheck);
    expect(digitProblems(wrongCheck).length).toBeGreaterThan(0);

    const fromNothing = clone(scene);
    const f = fromNothing.lines[0].frames.find((x) => x.rows?.includes('s0'))!;
    delete f.from!['r:s0:d1'];
    expect(digitProblems(fromNothing).length).toBeGreaterThan(0);

    const unkind = clone(scene);
    unkind.lines[0].frames[0].say = 'That was wrong.';
    expect(digitProblems(unkind).length).toBeGreaterThan(0);

    const missing = must({ id: 'mut2', mode: 'missing', divisor: 9, pattern: '7✻✻5', pick: 'smallest' });
    const skipped = clone(missing);
    skipped.answer = 4;
    expect(digitProblems(skipped).length).toBeGreaterThan(0);
    const wrongFill = clone(missing);
    wrongFill.lines.find((l) => l.kind === 'fill')!.frames[0].fill!.digit = 2;
    expect(digitProblems(wrongFill).length).toBeGreaterThan(0);
    const wrongPick = clone(missing);
    wrongPick.pick = 'largest';
    expect(digitProblems(wrongPick).length).toBeGreaterThan(0);

    const nudge = must({ id: 'mut3', mode: 'nudge', divisor: 5, factors: [527, 308], direction: 'add' });
    const farther = clone(nudge);
    const count = farther.rows.find((r) => r.kind === 'count')!;
    count.tokens[2].text = '9';
    count.tokens[4].text = '15';
    retext(farther);
    farther.answer = 9;
    expect(digitProblems(farther).length).toBeGreaterThan(0);
    const wrongProduct = clone(nudge);
    wrongProduct.rows.find((r) => r.kind === 'prod')!.tokens[4].text = '162326';
    retext(wrongProduct);
    expect(digitProblems(wrongProduct).length).toBeGreaterThan(0);
    const wrongWay = clone(nudge);
    wrongWay.direction = 'take';
    expect(digitProblems(wrongWay).length).toBeGreaterThan(0);
  });

  it('lays every scene out on a phone without overlaps', () => {
    const scenes = [
      ...WHICH.map(([divisor, numbers]) => must({ id: `lay-${divisor}-${numbers[0]}`, mode: 'which', divisor, numbers })),
      ...MISSING.map(([pattern, divisor, pick]) => must({ id: `lay-${pattern}`, mode: 'missing', divisor, pattern, pick })),
      ...NUDGE.map(([factors, direction, divisor]) => must({ id: `lay-${factors[0]}`, mode: 'nudge', divisor, factors, direction })),
    ];
    for (const scene of scenes) {
      const lay = digitLayout(scene);
      for (const p of Object.values(lay.tiles)) {
        expect(p.x).toBeGreaterThanOrEqual(14);
        expect(p.x).toBeLessThanOrEqual(lay.width - 14);
      }
      const ys = Object.values(lay.rows).map((r) => r.y + r.x / 1000);
      expect(new Set(ys).size).toBe(ys.length);
      for (const r of Object.values(lay.rows)) expect(r.y).toBeLessThan(lay.height);
    }
  });
});

interface BankQuestion {
  id: string;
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

const COVERAGE = { lessons: 0, made: 0, ids: [] as string[], shapes: {} as Record<string, number> };

describe('Grade 5 gr5_divisibility: every question with a lesson', () => {
  for (const q of bank('grade5/gr5_divisibility.json')) {
    const lesson = LESSONS[q.id];
    if (!lesson) continue;
    COVERAGE.lessons++;
    const living = factorBoardFromLesson(q.id, lesson.beats, correctText(q));
    if (!living) continue;
    COVERAGE.made++;
    COVERAGE.ids.push(q.id);
    const shape = isDigitScene(living.scene) ? living.scene.mode : 'tree';
    COVERAGE.shapes[shape] = (COVERAGE.shapes[shape] ?? 0) + 1;
    it(q.id + ': ' + living.scene.title, () => {
      expect(factorLogic.problems(living.scene)).toEqual([]);
      expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
      expect(living.after).toEqual([]);
      if (isDigitScene(living.scene)) expect(numbersIn(correctText(q))).toEqual([living.scene.answer]);
      const plan = livingPlan(living);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }

  it('covers the digit-rule questions', () => {
    // eslint-disable-next-line no-console
    console.log('divisibility coverage', JSON.stringify(COVERAGE));
    // 59 questions. The rest are prime listing and testing, remainders, multiples in a range,
    // "always divisible" puzzles, a rule for 7, factor stories that ask something else (the
    // most friends, the smallest number with 6 factors), and "all of these" keys.
    expect(COVERAGE.lessons).toBe(59);
    expect(COVERAGE.made).toBeGreaterThanOrEqual(22);
    // Floors per shape: which number passes, digits tried in order, the least to add, hidden
    // digits worked out (11 with stars, two-rule counting), and factor pairs.
    expect(COVERAGE.shapes.which ?? 0).toBeGreaterThanOrEqual(8);
    expect(COVERAGE.shapes.missing ?? 0).toBeGreaterThanOrEqual(2);
    expect(COVERAGE.shapes.nudge ?? 0).toBeGreaterThanOrEqual(3);
    expect(COVERAGE.shapes.solve ?? 0).toBeGreaterThanOrEqual(5);
    expect(COVERAGE.shapes.pairs ?? 0).toBeGreaterThanOrEqual(4);
    // Every question served before the third pass still is.
    for (const id of [
      'EXT_G5_WS_B4_002', 'EXT_G5_WS_B4_005', 'EXT_G5_WS_B4_006', 'EXT_G5_WS_B4_009', 'EXT_G5_WS_B4_010', 'EXT_G5_WS_B4_014',
      'VAR_EXT_G5_WS_B3_016_02', 'VAR_EXT_G5_WS_B3_017_02', 'VAR_EXT_G5_WS_B4_001_02', 'VAR_EXT_G5_WS_B4_003_02',
      'VAR_EXT_G5_WS_B4_006_02', 'VAR_EXT_G5_WS_B4_007_02', 'VAR_EXT_G5_WS_B4_012_02',
    ]) expect(COVERAGE.ids).toContain(id);
  });

  it('keeps out a lesson that answers before its working', () => {
    const beats: TeachBeat[] = [
      { say: 'Which one?', board: [{ op: 'write', id: 'q', text: 'Which number is divisible by 9?', label: true }] },
      { say: 'It is 7830.', board: [{ op: 'write', id: 'a', text: '7830 is divisible by 9', label: true, tone: 'answer' }] },
      { say: 'Add the digits.', board: [{ op: 'write', id: 'o0', text: '3127' }, { op: 'write', id: 'o1', text: '7830' }, { op: 'write', id: 's', text: '7 + 8 + 3 + 0 = 18' }] },
    ];
    expect(digitsFromLesson('trap', beats, '7830')).toBeNull();
  });
});
