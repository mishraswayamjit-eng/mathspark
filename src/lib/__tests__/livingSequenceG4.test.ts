import { describe, expect, it } from 'vitest';
import type { TeachBeat } from '@/lib/teach/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { livingLessonWithChapter } from '@/lib/living/registry';
import { sequenceProblems } from '@/lib/living/sequence/checks';
import { keyedTerms, whyNotSequenceLesson } from '@/lib/living/sequence/fromLesson';
import { g4Reading } from '@/lib/living/sequence/fromLessonG4';
import { sequenceLayout } from '@/lib/living/sequence/layout';
import { sequenceBoardAt } from '@/lib/living/sequence/state';
import type { SequenceScene } from '@/lib/living/sequence/types';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

/**
 * The sequence strip for Grade 4 (design/living-maths/G4-PLAN.md, Phase 2, agent F). Grade 4
 * sequences borrow gr5_sequences; the Grade 4 pass (src/lib/living/sequence/fromLessonG4.ts)
 * is tried only after every Grade 5 reading refuses. Every Grade 4 sequences question with a
 * lesson is tried here: each scene served must pass every truth rule, end on the keyed answer
 * printed as the key prints it (or hand back to the lesson's own ending), play the lesson's
 * own words around it, and fit the stage. Grade 5 is held by livingGrade5Unchanged and
 * livingServedGuard.
 */

const OPEN = [4, 5] as const;
/** Served after this pass (43 before it, 31 Dec 2026; 53 before the G4_C_ questions of 1 Jan 2027). Raise, never lower. */
const FLOOR = 93;

const opsOf = (beats: TeachBeat[]) => beats.flatMap((b) => b.board ?? []);

describe('sequence strip, Grade 4', () => {
  const qs: CensusQuestion[] = censusQuestions(4, { grades: OPEN }).filter((q) => q.node === 'gr4_sequences' && q.beats);
  const served = qs.flatMap((q) => {
    const found = livingLessonWithChapter(q.node, q.id, q.beats!, q.keyed, OPEN);
    return found && found.lesson.scene.board === 'sequence' ? [{ q, lesson: found.lesson, chapter: found.chapter }] : [];
  });

  it(`serves at least ${FLOOR} Grade 4 sequences questions on the strip`, () => {
    // 129 until 2 Jan 2027: 10 below-grade Grade 5 questions moved here (scripts/fixes/g5_below_grade.py).
    expect(qs.length).toBe(139);
    expect(served.length).toBeGreaterThanOrEqual(FLOOR);
  });

  it('every served scene passes every truth rule and ends on the key (or hands back)', () => {
    for (const { q, lesson, chapter } of served) {
      const scene = lesson.scene as SequenceScene;
      expect(chapter, q.id).toBe('gr5_sequences');
      expect(sequenceProblems(scene), q.id).toEqual([]);
      if (lesson.after.length === 0) {
        expect(keyedTerms(q.keyed), q.id).toEqual(scene.expect.printed);
      } else {
        // The lesson's own ending, with its whole board under it.
        expect(lesson.after, q.id).toEqual(q.beats!.slice(q.beats!.length - lesson.after.length));
        expect(opsOf(livingPlan(lesson).beats), q.id).toEqual(opsOf(q.beats!));
      }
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
      }
      expect(plan.asks.filter(Boolean).length, q.id).toBeLessThanOrEqual(2);
      const scene = lesson.scene as SequenceScene;
      const cursors = cursorsOf(scene);
      const end = sequenceBoardAt(scene, cursors[cursors.length - 1]);
      expect(end.boxes.size, q.id).toBe(scene.boxes.length);
      expect(end.ticks.size + end.ringBoxes.size + end.ringRows.size, q.id).toBeGreaterThan(0);
    }
  });

  it('fits every stage with child text at 20px or more', () => {
    const STAGES: Array<[number, number]> = [[340, 300], [340, 288], [600, 400], [830, 530]];
    const bad: string[] = [];
    for (const [w, h] of STAGES) {
      for (const { q, lesson } of served) {
        const lay = sequenceLayout(lesson.scene as SequenceScene, w, h);
        if (!lay.fits) bad.push(`${q.id} at ${w} × ${h}`);
        expect(Math.min(lay.boxFont, lay.labelFont, lay.rowFont), q.id).toBeGreaterThanOrEqual(20);
      }
    }
    expect(bad).toEqual([]);
  });

  it('reads the Grade 4 habits: a star, a plus-sign sum, a box hiding inside a growing pattern', () => {
    const byId = new Map(served.map((s) => [s.q.id, s.lesson.scene as SequenceScene]));
    // "519, 398, 277, 156, ★": the star is the box to fill.
    const star = byId.get('PYQ_2018_Q38');
    expect(star?.mode).toBe('fill');
    expect(star?.expect.printed).toEqual(['35']);
    // "1 + 3 + 5 + ... + 19 = ?": the run 1, 3, 5 up to 19, paired from the ends.
    const plus = byId.get('PH3_EXT_G4_FP_2022_030_02_b');
    expect(plus?.mode).toBe('sum');
    expect(plus?.count).toBe(10);
    expect(plus?.expect.printed).toEqual(['100']);
    // "2, 6, 12, 20, ?, 42, 56": the hidden box from its jump, then 42 and 56 checked.
    const inside = byId.get('Q_CH16_003');
    expect(inside?.mode).toBe('growing');
    expect(inside?.expect.printed).toEqual(['30']);
    expect(inside?.lines.filter((l) => l.kind === 'check').map((l) => l.text)).toEqual(['30 + 12 = 42', '42 + 14 = 56']);
    // "0.25, 0.50, 1, 1.75, *, 4": jumps taught by the lesson's own rows of differences.
    expect(byId.get('Q_CH16_011')?.expect.printed).toEqual(['2.75']);
  });

  it('keeps the lesson’s numbers: the Grade 4 reading changes words, never a number or a board op count', () => {
    for (const q of qs) {
      const read = g4Reading(q.beats!);
      expect(read.length).toBe(q.beats!.length);
      read.forEach((b, i) => expect((b.board ?? []).length, q.id).toBe((q.beats![i].board ?? []).length));
    }
  });

  it('still refuses what it cannot show truthfully (a few named refusals)', () => {
    const why = (id: string) => {
      const q = qs.find((x) => x.id === id)!;
      return whyNotSequenceLesson(q.id, q.beats!, q.keyed, 'gr5_sequences') ?? 'served';
    };
    // Jumps that double, not grow by a fixed step: no rule the strip knows.
    expect(why('PYQ_2016_Q01')).toMatch(/grade 4: no single rule fits/);
    // Each term the sum of the two before it.
    expect(why('Q_CH16_020')).toMatch(/grade 4: no single rule fits/);
    // The key is written as a square, "(14)²", and the lesson never writes 196.
    expect(why('EXT_G4_FP_2021_027')).toMatch(/grade 4: the key is not ours/);
  });
});
