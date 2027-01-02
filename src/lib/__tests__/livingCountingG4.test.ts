import { describe, expect, it } from 'vitest';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { countProblems } from '@/lib/living/counting/checks';
import { countingFromLesson } from '@/lib/living/counting/fromLesson';
import { countBoardAt } from '@/lib/living/counting/state';
import type { CountScene } from '@/lib/living/counting/types';
import { numbersIn } from '@/lib/living/lessonParts';
import { livingLessonWithChapter } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

/**
 * The counting boxes for Grade 4 (design/living-maths/G4-PLAN.md, Phase 2, agent F). Grade 4
 * counting borrows gr5_counting; the Grade 4 pass in src/lib/living/counting/fromLesson.ts runs
 * only in that chapter and only after the Grade 5 reading refuses. It reads two Grade 4 question
 * lines for shapes the board already has: digits each used once ("Digits 4, 7, 6, 9, each once.
 * 4-digit odd numbers?") and two-digit multiples ("2-digit multiples of 7: how many?"). Every
 * truth rule and every agreement with the lesson's numbers stands. Grade 5 is held by
 * livingGrade5Unchanged, livingServedGuard and livingCounting.
 */

const OPEN = [4, 5] as const;
/** Served after this pass (0 before it, 31 Dec 2026). Raise, never lower. */
const FLOOR = 5;

describe('counting boxes, Grade 4', () => {
  const qs: CensusQuestion[] = censusQuestions(4, { grades: OPEN }).filter((q) => q.node === 'gr4_counting' && q.beats);
  const served = qs.flatMap((q) => {
    const found = livingLessonWithChapter(q.node, q.id, q.beats!, q.keyed, OPEN);
    return found && found.lesson.scene.board === 'counting' ? [{ q, lesson: found.lesson, chapter: found.chapter }] : [];
  });

  it(`serves at least ${FLOOR} Grade 4 counting questions`, () => {
    // 94 until 2 Jan 2027: 3 below-grade Grade 5 questions moved here (scripts/fixes/g5_below_grade.py).
    expect(qs.length).toBe(97);
    expect(served.length).toBeGreaterThanOrEqual(FLOOR);
  });

  it('every served scene passes every truth rule and ends on the key', () => {
    for (const { q, lesson, chapter } of served) {
      const scene = lesson.scene as CountScene;
      expect(chapter, q.id).toBe('gr5_counting');
      expect(countProblems(scene), q.id).toEqual([]);
      expect(lesson.after, q.id).toEqual([]);
      expect(numbersIn(q.keyed), q.id).toEqual([scene.answer]);
      for (const c of cursorsOf(scene)) countBoardAt(scene, c);
    }
  });

  it('plays the lesson’s own words around the scene, kindly, with at most two turns', () => {
    for (const { q, lesson } of served) {
      const beats = q.beats!;
      expect(lesson.intro, q.id).toEqual(beats.slice(0, lesson.intro.length));
      const written = beats.flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' ? [op.text] : [])));
      expect(lesson.story, q.id).toEqual(written.slice(0, lesson.story.length));
      const plan = livingPlan(lesson);
      for (const line of livingSpokenLines(plan)) {
        expect(line, q.id).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        expect(line, q.id).not.toMatch(/^[a-z]/);
        expect(line, q.id).not.toMatch(/\b1 are\b/);
      }
      expect(plan.asks.filter(Boolean).length, q.id).toBeLessThanOrEqual(2);
    }
  });

  it('reads the Grade 4 lines: digits each used once, odd numbers, two-digit multiples', () => {
    const byId = new Map(served.map((s) => [s.q.id, s.lesson.scene as CountScene]));
    // "Digits 4, 7, 6, 9, each once. 4-digit odd numbers?": the units box first, 7 or 9.
    const odd = byId.get('EXT_G4_FP_2023_031');
    expect(odd?.slots?.parity).toBe('odd');
    expect(odd?.slots?.slots.map((s) => s.count)).toEqual([3, 2, 1, 2]);
    expect(odd?.answer).toBe(12);
    expect(byId.get('EXT_G4_FP_2025_019')?.answer).toBe(12);
    // "Digits 2, 0, 5, each once. 3-digit numbers?": zero can't lead.
    expect(byId.get('G4A_COUNTING_020')?.slots?.check).toEqual({ kind: 'list', numbers: [205, 250, 502, 520] });
    // "Digits 4 and 7, once each. 2-digit numbers?"
    expect(byId.get('G4A_COUNTING_040')?.answer).toBe(2);
    // "2-digit multiples of 7: how many?": 7 × 2 to 7 × 14, checked as 14 − 1.
    const mult = byId.get('G4A_COUNTING_017');
    expect(mult?.range?.check).toEqual({ kind: 'less', m: 14, t: 1 });
    expect(mult?.answer).toBe(13);
  });

  it('runs the Grade 4 pass only in the chapter Grade 4 borrows', () => {
    const q = qs.find((x) => x.id === 'G4A_COUNTING_020')!;
    expect(countingFromLesson(q.id, q.beats!, q.keyed, 'gr5_counting')).not.toBeNull();
    expect(countingFromLesson(q.id, q.beats!, q.keyed)).toBeNull();
    expect(countingFromLesson(q.id, q.beats!, q.keyed, 'gr5_mixed')).toBeNull();
  });

  it('still refuses what it cannot show truthfully (a few named refusals)', () => {
    const read = (id: string) => {
      const q = qs.find((x) => x.id === id)!;
      return countingFromLesson(q.id, q.beats!, q.keyed, 'gr5_counting');
    };
    // Two cases of different sizes ("3 × 2 = 6" ends in 0, "2 × 2 = 4" ends in 2): no one box splits them evenly.
    expect(read('G4A_COUNTING_030')).toBeNull();
    // "Numbers > 5000": the boxes know "below", not "above".
    expect(read('EXT_G4_FP_2024_029')).toBeNull();
    // Even numbers from 1 to 30, halved: the strip's check is runs of ten, and 1 to 30 is not whole runs.
    expect(read('G4A_COUNTING_006')).toBeNull();
  });
});
