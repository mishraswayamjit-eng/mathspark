import { describe, expect, it } from 'vitest';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { numbersIn } from '@/lib/living/lessonParts';
import { livingLessonWithChapter } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import { squareProblems } from '@/lib/living/squares/checks';
import { squaresReading } from '@/lib/living/squares/fromLesson';
import { squareBoardAt } from '@/lib/living/squares/state';
import type { SquareScene } from '@/lib/living/squares/types';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

/**
 * The square and root board for Grade 4 (design/living-maths/G4-PLAN.md, Phase 2, agent F).
 * Grade 4 squares borrow gr5_squares; the Grade 4 pass in src/lib/living/squares/fromLesson.ts
 * runs only in that chapter and only after every Grade 5 reading refuses. It puts a few Grade 4
 * question lines into the Grade 5 lessons' words (numbers never change) and reads a bare answer
 * ("5") as the line that works it out ("30 − 25 = 5"). Every Grade 5 shape and truth rule stands.
 * Grade 5 is held by livingGrade5Unchanged, livingServedGuard and livingSquares.
 */

const OPEN = [4, 5] as const;
/** Served on the squares board after this pass (12 before it, 31 Dec 2026). Raise, never lower. */
const FLOOR = 23;

const opsOf = (beats: TeachBeat[]) => beats.flatMap((b) => b.board ?? []);

describe('square and root board, Grade 4', () => {
  const qs: CensusQuestion[] = censusQuestions(4, { grades: OPEN }).filter((q) => q.node === 'gr4_squares' && q.beats);
  const served = qs.flatMap((q) => {
    const found = livingLessonWithChapter(q.node, q.id, q.beats!, q.keyed, OPEN);
    return found && found.lesson.scene.board === 'squares' ? [{ q, lesson: found.lesson, chapter: found.chapter }] : [];
  });

  it(`serves at least ${FLOOR} Grade 4 squares questions on the board`, () => {
    // 107 until 2 Jan 2027: 14 below-grade Grade 5 questions moved here (scripts/fixes/g5_below_grade.py).
    expect(qs.length).toBe(121);
    expect(served.length).toBeGreaterThanOrEqual(FLOOR);
  });

  it('every served scene passes every truth rule and ends on the key (or hands back)', () => {
    for (const { q, lesson, chapter } of served) {
      const scene = lesson.scene as SquareScene;
      expect(chapter, q.id).toBe('gr5_squares');
      expect(squareProblems(scene), q.id).toEqual([]);
      if (lesson.after.length === 0) {
        expect(numbersIn(q.keyed), q.id).toEqual([scene.expect.value]);
        const ring = scene.lines.find((l) => l.kind === 'result')!;
        expect(numbersIn(ring.text ?? ''), q.id).toContain(scene.expect.value);
      } else {
        expect(lesson.after, q.id).toEqual(q.beats!.slice(q.beats!.length - lesson.after.length));
        expect(opsOf(livingPlan(lesson).beats), q.id).toEqual(opsOf(q.beats!));
      }
      // The board can be drawn at every step.
      for (const c of cursorsOf(scene)) squareBoardAt(scene, c);
    }
  });

  it('plays the lesson’s own words around the scene, kindly, with at most two turns', () => {
    for (const { q, lesson } of served) {
      const beats = q.beats!;
      expect(lesson.intro, q.id).toEqual(beats.slice(0, lesson.intro.length));
      // The story card shows the lesson's own lines, never the board's reworded reading.
      const written = beats.flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' ? [op.text] : [])));
      expect(lesson.story, q.id).toEqual(written.slice(0, lesson.story.length));
      const plan = livingPlan(lesson);
      for (const line of livingSpokenLines(plan)) {
        expect(line, q.id).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        expect(line, q.id).not.toMatch(/^[a-z]/);
      }
      expect(plan.asks.filter(Boolean).length, q.id).toBeLessThanOrEqual(2);
    }
  });

  it('reads the Grade 4 habits: a bare answer, a left-over or extra story, "which one" by facts, the next square', () => {
    const byId = new Map(served.map((s) => [s.q.id, s.lesson.scene as SquareScene]));
    const at = (id: string) => {
      const s = byId.get(id);
      return s ? { goal: s.goal, value: s.expect.value } : null;
    };
    // "30 − ? = a perfect square (smallest ?)", answered "30 − 25 = 5" then "5".
    expect(at('G4A_SQUARES_010')).toEqual({ goal: 'nearest', value: 5 });
    // "150 children, biggest possible square. Left out = ?"
    expect(at('G4A_SQUARES_017')).toEqual({ goal: 'nearest', value: 6 });
    // "200 plants, all in a square. Extra plants needed = ?"
    expect(at('G4A_SQUARES_018')).toEqual({ goal: 'nearest', value: 25 });
    // "Which is a perfect square? 48 64 56 72", settled by 6 × 6, 7 × 7, 8 × 8, 9 × 9.
    expect(at('G4A_SQUARES_002')).toEqual({ goal: 'which', value: 64 });
    // "Greatest two-digit perfect square = ?"
    expect(at('G4A_SQUARES_009')).toEqual({ goal: 'boundary', value: 81 });
    // 64 tiles grown to the next square: a row, a column and a corner.
    expect(at('G4A_SQUARES_025')).toEqual({ goal: 'grow', value: 17 });
    // 2025 = 45 × 45: years until the next perfect square.
    expect(at('G4A_SQUARES_048')).toEqual({ goal: 'grow', value: 91 });
  });

  it('runs the Grade 4 pass only in the chapter Grade 4 borrows', () => {
    const q = qs.find((x) => x.id === 'G4A_SQUARES_010')!;
    expect(squaresReading(q.id, q.beats!, q.keyed, 'gr5_squares').lesson).not.toBeNull();
    expect(squaresReading(q.id, q.beats!, q.keyed).lesson).toBeNull();
    expect(squaresReading(q.id, q.beats!, q.keyed, 'gr5_fractions').lesson).toBeNull();
  });

  it('still refuses what it cannot show truthfully (a few named refusals)', () => {
    const read = (id: string) => {
      const q = qs.find((x) => x.id === id)!;
      return squaresReading(q.id, q.beats!, q.keyed, 'gr5_squares');
    };
    // Two numbers in the key ("157 & 68").
    expect(read('EXT_G4_FP_2021_018').why).toMatch(/the key is not one whole number/);
    // 8² + 15² = x²: several squares in one line. The Grade 5 readings still refuse it; since
    // r43 the Grade 4 reading serves it as a number found from its square, with the question line
    // left on the story card, and the scene passes every truth rule.
    const sum = read('EXT_G4_FP_2020_034');
    expect(sum.shape).toBe('grade4RootOfSum');
    expect(squareProblems(sum.lesson!.scene)).toEqual([]);
    expect(sum.lesson!.story).toEqual(['8² + 15² = x²']);
    // Which can be the number of men: 325 ends in 25, and the lesson never settles it.
    expect(read('PYQ_2016_Q31').lesson).toBeNull();
  });
});
