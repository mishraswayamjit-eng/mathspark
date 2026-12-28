import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { BOARDS, LIVING_NODES, boardOf, livingLessonFor } from '@/lib/living/registry';
import { teachFor } from '@/lib/teach/lookup';
import {
  LIVING_GROUPS,
  LIVING_SHOWCASE,
  findLivingLesson,
  labelAsLatex,
  livingLessonHref,
  livingLessonsForNode,
  nextLivingLesson,
} from '@/lib/living/showcase';

/**
 * The Living Maths home (/learn/living) lists the lessons in LIVING_GROUPS. Every
 * one must still be a real Grade 5 question that its board can play, found the
 * same way the lesson route finds it: through the registry.
 */

interface BankRow {
  id: string;
  node?: string;
  source?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const BANK: Record<string, { row: BankRow; node: string }> = {};
const root = path.join(process.cwd(), 'data', 'bank', 'grade5');
for (const file of readdirSync(root)) {
  if (!file.endsWith('.json')) continue;
  const rows = JSON.parse(readFileSync(path.join(root, file), 'utf8')) as BankRow[];
  for (const row of rows) BANK[row.id] = { row, node: row.node ?? file.replace(/\.json$/, '') };
}

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

describe('Living Maths home', () => {
  it('has one group for every board, and no other', () => {
    expect(LIVING_GROUPS.map((g) => g.board).sort()).toEqual(BOARDS.map((b) => b.board).sort());
  });

  it('lists each question once', () => {
    const ids = LIVING_GROUPS.flatMap((g) => g.lessons.map((l) => l.questionId));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps the equations it started with', () => {
    const flow = LIVING_GROUPS.find((g) => g.board === 'flow');
    expect(flow?.lessons.map((l) => l.questionId)).toEqual(LIVING_SHOWCASE.map((s) => s.questionId));
  });

  for (const group of LIVING_GROUPS) {
    describe(group.name, () => {
      const board = BOARDS.find((b) => b.board === group.board);

      it('has a few lessons and child-sized words', () => {
        expect(group.lessons.length).toBeGreaterThanOrEqual(3);
        expect(group.name.length).toBeLessThanOrEqual(34);
        for (const l of group.lessons) {
          expect(l.title.length, l.title).toBeLessThanOrEqual(36);
          expect(l.label.length, l.label).toBeLessThanOrEqual(32);
          expect(l.title + ' ' + l.label).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        }
      });

      for (const card of group.lessons) {
        it(card.questionId + ' still gets a scene from the ' + group.board + ' board', () => {
          const found = BANK[card.questionId];
          expect(found, card.questionId + ' is in the Grade 5 bank').toBeDefined();
          if (!found || !board) return;
          expect(found.node, 'filed under the chapter the card names').toBe(card.node);
          expect(LIVING_NODES.has(card.node)).toBe(true);
          expect(board.nodes.has(card.node)).toBe(true);
          // AI-written and imported-textbook questions have their own switches: not here.
          expect(String(found.row.source)).not.toMatch(/ai_generated|ipm_textbook/);
          const lesson = teachFor(card.questionId);
          expect(lesson, card.questionId + ' has a lesson').toBeDefined();
          if (!lesson) return;
          const living = livingLessonFor(found.node, card.questionId, lesson.beats, keyed(found.row));
          expect(living, card.questionId + ' gets a scene').not.toBeNull();
          if (!living) return;
          expect(boardOf(living.scene)?.board).toBe(group.board);
          expect(board.problems(living.scene)).toEqual([]);
        });
      }
    });
  }

  it('finds a lesson, its chapter mates and the one after it', () => {
    const found = findLivingLesson('EXT_G5_FP_2022_006');
    expect(found?.group.board).toBe('flow');
    expect(found?.lesson.paper).toBe('IPM 2022');
    expect(findLivingLesson('NOT_A_QUESTION')).toBeNull();

    expect(livingLessonsForNode('gr5_equations').length).toBe(LIVING_SHOWCASE.length);
    expect(livingLessonsForNode('gr5_speed').every((l) => l.node === 'gr5_speed')).toBe(true);
    expect(livingLessonsForNode('gr5_no_such_chapter')).toEqual([]);

    const last = LIVING_SHOWCASE[LIVING_SHOWCASE.length - 1].questionId;
    expect(nextLivingLesson(LIVING_SHOWCASE[0].questionId)?.questionId).toBe(LIVING_SHOWCASE[1].questionId);
    expect(nextLivingLesson(last)?.questionId).toBe(LIVING_SHOWCASE[0].questionId);
    expect(nextLivingLesson('NOT_A_QUESTION')).toBeNull();
  });

  it('builds lesson links', () => {
    expect(livingLessonHref('EXT_G5_FP_2022_006')).toBe('/learn/living/EXT_G5_FP_2022_006');
    expect(livingLessonHref('EXT_G5_FP_2022_006', true)).toBe('/learn/living/EXT_G5_FP_2022_006?from=topic');
  });

  it('writes a label as maths without touching a number', () => {
    expect(labelAsLatex('5x − 3 = 47')).toBe('5x - 3 = 47');
    expect(labelAsLatex('3.25 × 100')).toBe('3.25 \\times  100');
    expect(labelAsLatex('{(4 + 2 × 6) ÷ 4} − 4')).toBe('\\{(4 + 2 \\times  6) \\div  4\\} - 4');
  });
});
