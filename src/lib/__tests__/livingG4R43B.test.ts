import { describe, expect, it } from 'vitest';
import * as R from '@/lib/living/build/rational';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { g4GateProblems, spokenLinesOf } from '@/lib/living/g4Gate';
import { isGrade4Question } from '@/lib/living/expr/grade4';
import { ladderBoardAt } from '@/lib/living/ladder/board';
import { ladderProblems } from '@/lib/living/ladder/checks';
import { ladderFromLesson } from '@/lib/living/ladder/fromLesson';
import type { LadderScene } from '@/lib/living/ladder/types';
import { close, numbersIn } from '@/lib/living/lessonParts';
import { livingLessonFor } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

/**
 * The unit ladder for Grade 4, release 4.3 agent B. Grade 4 Units and Time borrow gr5_measurement;
 * the Grade 4 readers in src/lib/living/ladder/fromLesson.ts run only for Grade 4 question ids and
 * only after every Grade 5 reader (with the registry's `accept`, a way the Grade 4 gate refuses gives
 * way to the next reader). New shapes, each in the lesson's own route:
 *   mixed → one unit   "18 kg 84 g = ? kg": 84 ÷ 1000 = 0.084, 18 + 0.084 = 18.084 (ends on the key)
 *   one unit → mixed   "2.5 kg = ? kg ? g": 2.5 = 2 + 0.5, 0.5 × 1000 = 500 (ends on "2 kg 500 g")
 *   glasses, shared    "10 litres. Glasses of 125 ml": per litre, then 10000 ÷ 125 = 80; cups too;
 *                      and with some left over (20000 ÷ 300 = 200 ÷ 3, 300 × 66, 20000 − 19800)
 *   join, change first "3 kg 450 g": 3 × 1000 = 3000, 3000 + 450 = 3450, then the lesson carries on
 *   convert, later     the conversion sum after other lines ("800 ÷ 1000 = ?" first)
 *   convert, two steps "2 hours = ? seconds": 2 × 60 = 120, 120 × 60 = 7200
 * Grade 5 is held by livingGrade5Unchanged, livingServedGuard and livingLadder.
 */

const OPEN = [4, 5] as const;

/** Newly served by this pass, with the shape each is taught in. */
const NEW: Record<string, 'joinUp' | 'split' | 'glasses' | 'join' | 'convert' | 'convert2'> = {
  EXT_G4_FP_2022_031: 'joinUp',
  G4A_UNITS_001: 'joinUp',
  G4_C_UNITS_009: 'joinUp',
  G4_C_UNITS_010: 'joinUp',
  G4_C_UNITS_011: 'joinUp',
  G4_C_UNITS_012: 'joinUp',
  G4_C_UNITS_013: 'joinUp',
  G4_C_UNITS_014: 'joinUp',
  PYQ_2017_Q30: 'joinUp',
  PYQ_2019_Q37: 'joinUp',
  PYQ_2016_Q38: 'split',
  PYQ_2018_Q09: 'split',
  Q_CH12_006: 'split',
  Q_CH12_018: 'split',
  Q_CH12_019: 'split',
  Q_CH12_020: 'split',
  G4_C_UNITS_020: 'glasses',
  G4_C_UNITS_021: 'glasses',
  G4_C_UNITS_022: 'glasses',
  G4_C_UNITS_023: 'glasses',
  G4_C_UNITS_024: 'glasses',
  VAR2_EXT_G4_FP_2016_021_02: 'glasses',
  G4_C_UNITS_031: 'join',
  G4_C_UNITS_032: 'join',
  G4_C_UNITS_033: 'join',
  G4_C_UNITS_034: 'join',
  G4A_UNITS_037: 'convert',
  Q_CH12_013: 'convert',
  Q_CH17_023: 'convert2',
};

describe('unit ladder, Grade 4 (release 4.3, agent B)', () => {
  const g4 = censusQuestions(4, { grades: OPEN });
  const byId = new Map(g4.map((q) => [q.id, q]));

  it('serves every listed question on the ladder, true, past the Grade 4 gate, ending on the key or handing back', () => {
    for (const [id, shape] of Object.entries(NEW)) {
      const q = byId.get(id) as CensusQuestion;
      expect(q, id).toBeDefined();
      expect(q.beats, id).not.toBeNull();
      const lesson = livingLessonFor(q.node, id, q.beats!, q.keyed, OPEN);
      expect(lesson, id).not.toBeNull();
      const scene = lesson!.scene as LadderScene;
      expect(scene.board, id).toBe('ladder');
      expect(ladderProblems(scene), id).toEqual([]);
      expect(g4GateProblems(lesson!, q.beats!), id).toEqual([]);
      for (const c of cursorsOf(scene)) ladderBoardAt(scene, c);
      const keyed = numbersIn(q.keyed);
      if (shape === 'join') {
        // Hands back after two steps of working, at the lesson's own line.
        expect(scene.shape, id).toBe('prelude');
        expect(lesson!.after.length, id).toBeGreaterThan(0);
      } else if (shape === 'split') {
        // "2 kg 500 g": the whole units ringed, then the part in the small unit.
        expect(scene.shape, id).toBe('mixed');
        expect(lesson!.after, id).toEqual([]);
        const split = scene.lines[0].frames.find((f) => f.split)!.split!;
        expect(keyed.length, id).toBe(2);
        expect(close(keyed[0], R.toNumber(split.into[0].value)), id).toBe(true);
        expect(close(keyed[1], R.toNumber(scene.answer.value)), id).toBe(true);
      } else {
        expect(lesson!.after, id).toEqual([]);
        expect(keyed.length, id).toBe(1);
        expect(close(keyed[0], R.toNumber(scene.answer.value)), id).toBe(true);
      }
    }
  });

  it('plays the lesson’s own words around the scene, kindly, with at most two turns', () => {
    for (const id of Object.keys(NEW)) {
      const q = byId.get(id) as CensusQuestion;
      const beats = q.beats!;
      const lesson = livingLessonFor(q.node, id, beats, q.keyed, OPEN)!;
      expect(lesson.intro, id).toEqual(beats.slice(0, lesson.intro.length));
      const plan = livingPlan(lesson);
      for (const line of livingSpokenLines(plan)) expect(line, id).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      // The scene's own words (the lesson's intro is its own): "1 kilogram", never "1 kilograms".
      for (const line of spokenLinesOf(lesson.scene)) expect(line, id).not.toMatch(/\b1 (kilograms|grams|litres|millilitres|metres|kilometres|hours|minutes|are)\b/);
      expect(plan.asks.filter(Boolean).length, id).toBeLessThanOrEqual(2);
    }
  });

  it('teaches each shape in the lesson’s own sums', () => {
    const ledger = (id: string) => {
      const q = byId.get(id) as CensusQuestion;
      const scene = livingLessonFor(q.node, id, q.beats!, q.keyed, OPEN)!.scene as LadderScene;
      return scene.lines.filter((l) => l.kind === 'solve').flatMap((l) => l.frames.flatMap((f) => (f.ledger ? [f.ledger] : [])));
    };
    expect(ledger('G4_C_UNITS_009')).toEqual(['84 ÷ 1000 = 0.084', '18 + 0.084 = 18.084']);
    expect(ledger('Q_CH12_018')).toEqual(['2 + 0.5 = 2.5', '0.5 × 1000 = 500']);
    expect(ledger('G4_C_UNITS_020')).toEqual(['10 × 1000 = 10000', '125 × 8 = 1000', '10000 ÷ 125 = 80']);
    expect(ledger('G4_C_UNITS_031')).toEqual(['3 × 1000 = 3000', '3000 + 450 = 3450']);
    expect(ledger('Q_CH12_013')).toEqual(['800 ÷ 1000 = 0.8']);
    expect(ledger('Q_CH17_023')).toEqual(['2 × 60 = 120', '120 × 60 = 7200']);
    // Cups, not glasses, when the question pours cups.
    const cups = byId.get('G4_C_UNITS_021') as CensusQuestion;
    const cupScene = livingLessonFor(cups.node, cups.id, cups.beats!, cups.keyed, OPEN)!.scene as LadderScene;
    expect(cupScene.fill?.glassName).toBe('cup');
  });

  it('the split rule refuses parts that do not make the token, or a part of a whole unit or more', () => {
    const q = byId.get('Q_CH12_018') as CensusQuestion;
    const scene = livingLessonFor(q.node, q.id, q.beats!, q.keyed, OPEN)!.scene as LadderScene;
    const broken = JSON.parse(JSON.stringify(scene)) as LadderScene;
    const split = broken.lines[0].frames.find((f) => f.split)!.split!;
    split.into[1].value = R.q(3, 5);
    expect(ladderProblems(broken).some((p) => p.includes('do not make the token'))).toBe(true);
    const big = JSON.parse(JSON.stringify(scene)) as LadderScene;
    const s2 = big.lines[0].frames.find((f) => f.split)!.split!;
    s2.into[0].value = R.q(1);
    s2.into[1].value = R.q(3, 2);
    expect(ladderProblems(big).some((p) => p.includes('not less than one unit'))).toBe(true);
  });

  it('leaves every Grade 5 question as it was: the Grade 4 readers never run for a Grade 5 id', () => {
    const accept = () => true;
    for (const q of censusQuestions(5, { grades: OPEN })) {
      expect(isGrade4Question(q.id), q.id).toBe(false);
      if (q.node !== 'gr5_measurement' || !q.beats) continue;
      const before = ladderFromLesson(q.id, q.beats, q.keyed, q.node);
      const after = ladderFromLesson(q.id, q.beats, q.keyed, q.node, accept);
      expect(JSON.stringify(after), q.id).toBe(JSON.stringify(before));
      if (before) expect(before.scene.shape, q.id).not.toBe('mixed');
    }
  });
});
