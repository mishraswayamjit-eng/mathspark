/**
 * Grade 4 on the expressions board, round 43 (agent E).
 *
 * Four more Grade 4 lesson shapes, tried only for Grade 4 bank questions and only after every
 * earlier expressions reader has refused or been turned away by the Grade 4 gate
 * (`grade4More` in src/lib/living/expr/fromLesson.ts):
 *   - the keyed answer is one of the option expressions, tried with the given values, in the
 *     lesson's own working ("7x + 8y" with x = 3, y = 4), handing back to the lesson;
 *   - a sign to put in a box ("25 × 4 − 36 □ 8 × 8"): the left side worked out, then hand back;
 *   - a run whose lesson writes a step bare before restating it ("5804 − 3879", then "= 1925");
 *   - the lesson's own steps joined into one line (board rule 20, `parts`): at least three
 *     steps, at least one that joins two earlier results, at least one × or ÷.
 *
 * Checks here:
 *   - every newly served id is served by the expressions board, passes the board's truth
 *     checks and the Grade 4 gate, and ends on the keyed number or hands back;
 *   - the new scene is made only under a Grade 4 id;
 *   - for every Grade 5 bank question the Grade 4 path never runs (the expressions board gives
 *     the same lesson whatever the gate would say);
 *   - a parts scene or a sign box with a false line is refused.
 *
 * No database, no model.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { exprFromLesson } from '@/lib/living/expr/fromLesson';
import { exprProblems } from '@/lib/living/expr/checks';
import type { ExprScene } from '@/lib/living/expr/types';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { numbersIn } from '@/lib/living/lessonParts';
import { livingLessonFor, livingLessonWithChapter } from '@/lib/living/registry';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

const OPEN = [4, 5] as const;

/** Measured 2 Jan 2027 (compare against base_g4: 1890 -> 1925, nothing lost or changed). */
const NEW_IDS = [
  // gr4_operations
  'EXT_G4_FP_2020_030', 'G4A_OPERATIONS_023', 'G4B_OPERATIONS_036', 'G4B_OPERATIONS_037',
  'G4B_OPERATIONS_038', 'G4B_OPERATIONS_039', 'G4B_OPERATIONS_051', 'G4B_OPERATIONS_052',
  'G4B_OPERATIONS_053', 'G4B_OPERATIONS_054', 'G4B_OPERATIONS_055', 'G4B_OPERATIONS_056',
  'G4B_OPERATIONS_057', 'G4B_OPERATIONS_058', 'G4B_OPERATIONS_059', 'G4B_OPERATIONS_060',
  'PYQ_2016_Q26', 'PYQ_2019_Q38',
  // gr4_decimals
  'G4A_DECIMALS_049', 'Q_CH11_022',
  // gr4_algebra
  'EXT_G4_FP_2024_022', 'G4_C_ALGEBRA_025', 'G4_C_ALGEBRA_026', 'G4_C_ALGEBRA_027', 'G4_C_ALGEBRA_028',
  // gr4_data
  'G4A_DATA_035', 'G4A_DATA_036', 'G4A_DATA_037', 'G4A_DATA_041', 'G4A_DATA_047', 'Q_DH_007', 'Q_DH_016',
  // gr4_ages, gr4_counting
  'G4A_AGES_026', 'G4A_COUNTING_030', 'G4A_COUNTING_034',
];

const lineTexts = (scene: ExprScene) => scene.lines.map((l) => l.text);

describe('Grade 4 round 43 (E): the newly served expressions scenes', () => {
  let byId = new Map<string, CensusQuestion>();
  beforeAll(() => {
    byId = new Map(censusQuestions(4, { grades: OPEN }).map((q) => [q.id, q]));
  }, 180000);

  it('each is the expressions board, passes its truth checks and the Grade 4 gate, and ends on the key or hands back', () => {
    for (const id of NEW_IDS) {
      const q = byId.get(id);
      expect(q, id).toBeDefined();
      if (!q || !q.beats) throw new Error(`${id}: no lesson`);
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      expect(lesson, id).not.toBeNull();
      if (!lesson) continue;
      const scene = lesson.scene as unknown as ExprScene;
      expect(scene.board, id).toBe('expr');
      expect(exprProblems(scene), id).toEqual([]);
      expect(g4GateProblems(lesson, q.beats), id).toEqual([]);
      if (lesson.after.length === 0 && !scene.claim) {
        const value = numbersIn(scene.value);
        expect(value.length, id).toBeGreaterThan(0);
        expect(numbersIn(q.keyed), `${id}: ${scene.value} vs ${q.keyed}`).toContain(value[value.length - 1]);
      }
    }
  });

  it('each new scene is made only under a Grade 4 id', () => {
    NEW_IDS.forEach((id, n) => {
      const q = byId.get(id);
      if (!q || !q.beats) throw new Error(`${id}: no lesson`);
      const found = livingLessonWithChapter(q.node, q.id, q.beats, q.keyed, OPEN);
      expect(found, id).not.toBeNull();
      if (!found) return;
      const served = lineTexts(found.lesson.scene as unknown as ExprScene);
      const asOther = exprFromLesson(`G5CHECK_${n}`, q.beats, q.keyed, found.chapter, () => true);
      const other = asOther ? lineTexts(asOther.scene as unknown as ExprScene) : null;
      expect(other, id).not.toEqual(served);
    });
  });

  it('refuses a parts scene or a sign box with a false line', () => {
    const sceneOf = (id: string): ExprScene => {
      const q = byId.get(id);
      if (!q || !q.beats) throw new Error(`${id}: no lesson`);
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      if (!lesson) throw new Error(`${id}: not served`);
      return JSON.parse(JSON.stringify(lesson.scene)) as ExprScene;
    };

    const parts = sceneOf('G4A_DATA_036');
    expect(parts.parts?.length).toBeGreaterThanOrEqual(3);
    const badPart = { ...parts, parts: parts.parts!.map((p, i) => (i === 0 ? p.replace('= 600', '= 700') : p)) };
    expect(exprProblems(badPart).length).toBeGreaterThan(0);
    const shortParts = { ...parts, parts: parts.parts!.slice(0, 2) };
    expect(exprProblems(shortParts).length).toBeGreaterThan(0);

    const box = sceneOf('G4B_OPERATIONS_059');
    expect(box.claim).toMatchObject({ kind: 'box', sign: '=' });
    const badSign = { ...box, claim: { ...(box.claim as object), sign: '<' } } as ExprScene;
    expect(exprProblems(badSign).length).toBeGreaterThan(0);
  });
});

describe('Grade 4 round 43 (E): Grade 5 is untouched', () => {
  it('for every Grade 5 bank question the expressions board gives the same lesson whatever the gate says', () => {
    const qs = censusQuestions(5, { grades: [5] });
    let checked = 0;
    for (const q of qs) {
      if (!q.beats) continue;
      const plain = exprFromLesson(q.id, q.beats, q.keyed, q.node);
      const refused = exprFromLesson(q.id, q.beats, q.keyed, q.node, () => false);
      expect(JSON.stringify(refused), q.id).toBe(JSON.stringify(plain));
      checked++;
    }
    expect(checked).toBeGreaterThan(2000);
  }, 240000);
});
