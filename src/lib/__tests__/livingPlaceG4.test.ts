/**
 * Grade 4 on the place-value board (design/living-maths/G4-PLAN.md, Phase 2, section 3).
 *
 * The board learned some Grade 4 lesson shapes: small sums split into tens and ones, which
 * option's digits add up to a number, a place-value chart labelled "ones 9, tens 8, ...",
 * the greatest or smallest number made from given digits (with or without odd or even),
 * the greatest or smallest of three or more numbers, and change from a payment. They are tried
 * only for Grade 4 bank questions (src/lib/living/expr/grade4.ts), so every Grade 5 scene stays
 * as it was.
 *
 * Checks here:
 *   - over every Grade 4 question of the topics this work touched, each served place-value
 *     scene passes the board's truth checks and ends on the keyed answer (or hands back);
 *   - the Grade 4 shapes serve the measured questions per topic, and the same lesson under a
 *     non-Grade 4 id is refused.
 *
 * No database, no model.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { buildArrangeScene } from '@/lib/living/place/digits';
import { buildColumnScene, smallSum } from '@/lib/living/place/build';
import { placeProblems } from '@/lib/living/place/checks';
import { keyedNumber, placeFromLesson } from '@/lib/living/place/fromLesson';
import { eq, parseDec, type Dec } from '@/lib/living/place/num';
import type { PlaceScene } from '@/lib/living/place/types';
import { livingLessonFor } from '@/lib/living/registry';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

const OPEN = [4, 5] as const;
const TOPICS = ['gr4_algebra', 'gr4_puzzles', 'gr4_numbers', 'gr4_operations', 'gr4_decimals'];

/**
 * Grade 4-only place scenes per topic (raise when it grows). Re-measured 1 Jan 2027 with the
 * Grade 4 gate (src/lib/living/g4Gate.ts): decimals fell from 10 to 2 because most of them only
 * added up an answer the lesson had already worked out (the gate's last-step rule).
 */
const GRADE4_ONLY_FLOORS: Record<string, number> = {
  gr4_numbers: 13,
  gr4_operations: 22,
  gr4_decimals: 2,
};

const d = (s: string) => parseDec(s) as Dec;

describe('Grade 4 on the place-value board', () => {
  let qs: CensusQuestion[] = [];
  beforeAll(() => {
    qs = censusQuestions(4, { grades: OPEN }).filter((q) => TOPICS.includes(q.node));
  }, 120000);

  it('every served place-value scene passes the truth checks and ends on the keyed answer or hands back', () => {
    let checked = 0;
    for (const q of qs) {
      if (q.board !== 'place' || !q.beats) continue;
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      expect(lesson, q.id).not.toBeNull();
      if (!lesson) continue;
      const scene = lesson.scene as unknown as PlaceScene;
      expect(placeProblems(scene), q.id).toEqual([]);
      if (scene.ends === 'answer') {
        const keyed = keyedNumber(q.keyed);
        const value = parseDec(scene.answer.value);
        expect(keyed && value && eq(keyed, value), `${q.id}: ${scene.answer.value} vs ${q.keyed}`).toBe(true);
      } else {
        expect(lesson.after.length, q.id).toBeGreaterThan(0);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('the Grade 4 shapes serve the measured questions, and only under a Grade 4 id', () => {
    const grade4Only: Record<string, string[]> = {};
    let n = 0;
    for (const q of qs) {
      if (q.board !== 'place' || !q.beats) continue;
      expect(placeFromLesson(q.id, q.beats, q.keyed), q.id).not.toBeNull();
      if (placeFromLesson(`G5CHECK_${n++}`, q.beats, q.keyed) === null) (grade4Only[q.node] ??= []).push(q.id);
    }
    for (const [node, floor] of Object.entries(GRADE4_ONLY_FLOORS)) {
      expect((grade4Only[node] ?? []).length, node).toBeGreaterThanOrEqual(floor);
    }
    // One of each shape, by name.
    expect(grade4Only.gr4_numbers).toEqual(expect.arrayContaining(['Q_CH01_001', 'Q_CH01_010']));
    expect(grade4Only.gr4_operations).toEqual(expect.arrayContaining(['Q_CH06_024_V07']));
    expect(grade4Only.gr4_decimals).toEqual(expect.arrayContaining(['Q_CH11_013']));
  });
});

describe('Grade 4 place-value parts', () => {
  it('a small sum is two whole numbers under 100, at least one with tens, never going below 0', () => {
    expect(smallSum('+', [d('4'), d('11')])).toBe(true);
    expect(smallSum('−', [d('47'), d('23')])).toBe(true);
    expect(smallSum('+', [d('4'), d('5')])).toBe(false);
    expect(smallSum('−', [d('23'), d('47')])).toBe(false);
    expect(smallSum('+', [d('120'), d('5')])).toBe(false);
    expect(smallSum('+', [d('1.5'), d('12')])).toBe(false);
    expect(smallSum('×', [d('12'), d('3')])).toBe(false);
  });

  it('a small column sum is built only when marked small, and passes the truth checks', () => {
    expect(buildColumnScene({ id: 't', op: '+', terms: [d('36'), d('47')] })).toBeNull();
    const scene = buildColumnScene({ id: 't', op: '+', terms: [d('36'), d('47')], small: true });
    expect(scene).not.toBeNull();
    if (scene) {
      expect(placeProblems(scene)).toEqual([]);
      expect(scene.answer.value).toBe('83');
    }
  });

  it('arranges digits into the greatest or smallest number with no odd or even rule', () => {
    const greatest = buildArrangeScene({ id: 'a', digits: [7, 0, 3, 5], goal: 'greatest', ends: 'answer' });
    expect(greatest?.answer.value).toBe('7530');
    if (greatest) expect(placeProblems(greatest)).toEqual([]);
    const smallest = buildArrangeScene({ id: 'b', digits: [7, 0, 3, 5], goal: 'smallest', ends: 'answer' });
    expect(smallest?.answer.value).toBe('3057');
    if (smallest) expect(placeProblems(smallest)).toEqual([]);
  });
});
