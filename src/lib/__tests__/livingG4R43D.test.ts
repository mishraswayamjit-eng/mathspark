/**
 * Grade 4 Living Maths, round 43, agent D: the place-value board works a lesson's chain of two or
 * three written sums step by step (src/lib/living/place/chain.ts, `chainLesson` in
 * src/lib/living/place/fromLesson.ts): "9 × 10 = 90, 9 × 2 = 18, 90 + 18 = 108", "6 × 10 = 60,
 * Rs.110 − Rs.60 = Rs.50", a decimal sum and then a difference.
 *
 * Checks here:
 *   - every newly served question (listed by id) gets a place-value scene from the registry that
 *     passes the board's truth checks and the Grade 4 gate and ends on the keyed answer (or hands
 *     back to the lesson's own ending);
 *   - the chain is a Grade 4 way only: the same lessons under a non-Grade 4 id are refused, and no
 *     Grade 5 bank question has a Grade 4 id, so no Grade 5 scene can come from it;
 *   - the chain's parts: which lines it reads and which steps it builds.
 *
 * No database, no model.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { buildChainScene } from '@/lib/living/place/chain';
import { placeProblems } from '@/lib/living/place/checks';
import { chainArith, keyedNumber, placeFromLesson } from '@/lib/living/place/fromLesson';
import { eq, parseDec, type Dec } from '@/lib/living/place/num';
import type { PlaceScene } from '@/lib/living/place/types';
import { isGrade4Question } from '@/lib/living/expr/grade4';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { livingLessonFor } from '@/lib/living/registry';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

const OPEN = [4, 5] as const;

/** Newly served by this round (measured 2 Jan 2027 with the kit's zzG4Scenes + compare.py). */
const NEW_IDS = [
  'G4B_NUMBERS_007', 'G4B_NUMBERS_008', 'G4B_NUMBERS_009',
  'BOOST_EXT_G4_FP_2016_012_05', 'BOOST_EXT_G4_FP_2016_016_05',
  // G4B_OPERATIONS_051 to 056 were served here too, but the expressions board's Grade 4 readers of the
  // same round (livingG4R43E.test.ts) also teach them, in the same chapter, and this chain steps aside
  // for that board: they are held there.
  'Q_CH09_020', 'Q_CH11_014_V09',
  'VAR2_EXT_G4_FP_2017_002_03', 'VAR2_EXT_G4_FP_2024_001_03', 'VAR2_EXT_G4_WS2_CH13_005_03',
  'BOOST_EXT_G4_FP_2024_014_06',
  'G4A_DECIMALS_013', 'G4A_DECIMALS_020', 'G4A_DECIMALS_021', 'G4A_DECIMALS_024', 'G4A_DECIMALS_035',
  'G4B_DECIMALS_024', 'G4B_DECIMALS_025', 'G4B_DECIMALS_026', 'G4B_DECIMALS_027', 'G4B_DECIMALS_028',
  'VAR2_EXT_G4_FP_2017_021_01', 'VAR2_EXT_G4_FP_2022_025_04_p2b', 'VAR2_EXT_G4_FP_2024_014_01',
  'G4A_DATA_029',
];

const d = (s: string) => parseDec(s) as Dec;

describe('Grade 4 chains of written sums on the place-value board', () => {
  let byId = new Map<string, CensusQuestion>();
  beforeAll(() => {
    byId = new Map(censusQuestions(4, { grades: OPEN }).map((q) => [q.id, q]));
  }, 120000);

  it('every newly served question gets a sound place-value scene that ends on the keyed answer', () => {
    expect(NEW_IDS.length).toBe(25);
    for (const id of NEW_IDS) {
      const q = byId.get(id);
      expect(q, id).toBeDefined();
      if (!q || !q.beats) continue;
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      expect(lesson, id).not.toBeNull();
      if (!lesson) continue;
      const scene = lesson.scene as unknown as PlaceScene;
      expect(scene.board, id).toBe('place');
      expect(placeProblems(scene), id).toEqual([]);
      expect(g4GateProblems(lesson, q.beats), id).toEqual([]);
      if (scene.ends === 'answer') {
        const keyed = keyedNumber(q.keyed);
        const value = parseDec(scene.answer.value);
        expect(!!keyed && !!value && eq(keyed, value), `${id}: ${scene.answer.value} vs ${q.keyed}`).toBe(true);
      } else {
        expect(lesson.after.length, id).toBeGreaterThan(0);
      }
    }
  });

  it('is a Grade 4 way only: under a non-Grade 4 id the same lessons never get the Grade 4 scene', () => {
    // The Grade 5 readers may still read such a lesson (as they always did; the Grade 4 gate
    // refuses it for a Grade 4 question), but never into the scene the chain builds.
    let n = 0;
    for (const id of NEW_IDS) {
      const q = byId.get(id);
      if (!q || !q.beats) continue;
      const own = placeFromLesson(id, q.beats, q.keyed, q.node);
      expect(own, id).not.toBeNull();
      const other = placeFromLesson(`G5CHECK_${n++}`, q.beats, q.keyed, q.node);
      if (other) expect(JSON.stringify(other.scene), id).not.toBe(JSON.stringify({ ...own?.scene, id: other.scene.id }));
    }
  });

  it('no Grade 5 bank question has a Grade 4 id, so the chain never reads one', () => {
    const g5 = censusQuestions(5, { grades: OPEN });
    expect(g5.length).toBeGreaterThan(0);
    expect(g5.filter((q) => isGrade4Question(q.id)).map((q) => q.id)).toEqual([]);
  }, 120000);
});

describe('chain parts', () => {
  it('reads a true line of one operation, and refuses an untrue one', () => {
    expect(chainArith('9 × 12 = 90 + 18 = 108')).not.toBeNull();
    expect(chainArith('Rs.97 − Rs.72 = Rs.25')).not.toBeNull();
    expect(chainArith('9 × 12 = 90 + 19 = 108')).toBeNull();
    expect(chainArith('97 − 72 = 26')).toBeNull();
  });

  it('builds two steps in order, ending on the last result, and passes the truth checks', () => {
    const scene = buildChainScene({
      id: 't',
      steps: [
        { op: '×', terms: [d('9'), d('12')] },
        { op: '−', terms: [d('128'), d('108')] },
      ],
    });
    expect(scene).not.toBeNull();
    if (scene) {
      expect(placeProblems(scene)).toEqual([]);
      expect(scene.answer.value).toBe('20');
    }
  });

  it('refuses one step alone, and a digit past the thousandths', () => {
    expect(buildChainScene({ id: 't', steps: [{ op: '+', terms: [d('120'), d('35')] }] })).toBeNull();
    expect(buildChainScene({
      id: 't',
      steps: [
        { op: '+', terms: [d('12.1212'), d('17.005')] },
        { op: '−', terms: [d('29.1262'), d('9.1102')] },
      ],
    })).toBeNull();
  });
});
