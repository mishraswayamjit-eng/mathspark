import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { BOARDS, LIVING_NODES, boardChaptersFor, boardOf, livingLessonFor } from '@/lib/living/registry';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { gradeOfNode } from '@/lib/living/grades';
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
 * one must still be a real question of its card's grade that its board can play,
 * found the same way the lesson route finds it: through the registry (a Grade 4
 * card with Living Maths open to Grades 4 and 5, through its borrowed chapters and
 * the Grade 4 gate).
 */

interface BankRow {
  id: string;
  node?: string;
  source?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const BANK: Record<string, { row: BankRow; node: string; grade: number }> = {};
for (const grade of [4, 5]) {
  const root = path.join(process.cwd(), 'data', 'bank', 'grade' + grade);
  for (const file of readdirSync(root)) {
    if (!file.endsWith('.json')) continue;
    const rows = JSON.parse(readFileSync(path.join(root, file), 'utf8')) as BankRow[];
    for (const row of rows) BANK[row.id] = { row, node: row.node ?? file.replace(/\.json$/, ''), grade };
  }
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
    const grade5 = flow?.lessons.filter((l) => gradeOfNode(l.node) === 5);
    expect(grade5?.map((l) => l.questionId)).toEqual(LIVING_SHOWCASE.map((s) => s.questionId));
  });

  it('names no paper and no year on any card', () => {
    const words = LIVING_GROUPS.flatMap((g) => g.lessons.map((l) => l.title + ' ' + l.label))
      .concat(LIVING_SHOWCASE.map((s) => s.title + ' ' + s.sub));
    for (const w of words) expect(w).not.toMatch(/\bIPM\b|\b20[12]\d\b|past paper/i);
    for (const g of LIVING_GROUPS) for (const l of g.lessons) expect(Object.keys(l)).not.toContain('paper');
  });

  it('has Grade 4 cards for every board that serves Grade 4, from the authored bank and worksheets only', () => {
    const grade4 = LIVING_GROUPS.flatMap((g) => g.lessons.filter((l) => gradeOfNode(l.node) === 4).map((l) => ({ board: g.board, l })));
    const boards = new Set(grade4.map((c) => c.board));
    for (const b of BOARDS) {
      if (b.board === 'ledger' || b.board === 'journey') continue; // no Grade 4 question served yet
      expect(boards.has(b.board), b.board + ' has a Grade 4 card').toBe(true);
    }
    for (const c of grade4) expect(c.l.questionId).toMatch(/^(G4A_|Q_CH)/);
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
          const grade = gradeOfNode(card.node);
          expect(found, card.questionId + ' is in the bank').toBeDefined();
          if (!found || !board) return;
          expect(found.grade, 'in the bank of the grade its chapter names').toBe(grade);
          expect(found.node, 'filed under the chapter the card names').toBe(card.node);
          const grades = grade === 4 ? [4, 5] : [5];
          const chapters = boardChaptersFor(card.node, grades);
          if (grade === 5) expect(LIVING_NODES.has(card.node)).toBe(true);
          expect(chapters.some((c) => board.nodes.has(c)), 'the board serves the chapter').toBe(true);
          // AI-written and imported-textbook questions have their own switches: not here.
          expect(String(found.row.source)).not.toMatch(/ai_generated|ipm_textbook/);
          const lesson = teachFor(card.questionId);
          expect(lesson, card.questionId + ' has a lesson').toBeDefined();
          if (!lesson) return;
          const living = livingLessonFor(found.node, card.questionId, lesson.beats, keyed(found.row), grades);
          expect(living, card.questionId + ' gets a scene').not.toBeNull();
          if (!living) return;
          expect(boardOf(living.scene)?.board).toBe(group.board);
          expect(board.problems(living.scene)).toEqual([]);
          if (grade === 4) {
            expect(g4GateProblems(living, lesson.beats)).toEqual([]);
            // A showcase card plays its own working to the end, not a hand-back.
            expect(living.after).toEqual([]);
          }
        });
      }
    });
  }

  it('finds a lesson, its chapter mates and the one after it', () => {
    const found = findLivingLesson('EXT_G5_FP_2022_006');
    expect(found?.group.board).toBe('flow');
    expect(found?.lesson.node).toBe('gr5_equations');
    expect(findLivingLesson('NOT_A_QUESTION')).toBeNull();

    expect(livingLessonsForNode('gr5_equations').length).toBe(LIVING_SHOWCASE.length);
    expect(livingLessonsForNode('gr5_speed').every((l) => l.node === 'gr5_speed')).toBe(true);
    expect(livingLessonsForNode('gr5_no_such_chapter')).toEqual([]);

    const last = LIVING_SHOWCASE[LIVING_SHOWCASE.length - 1].questionId;
    expect(nextLivingLesson(LIVING_SHOWCASE[0].questionId)?.questionId).toBe(LIVING_SHOWCASE[1].questionId);
    expect(nextLivingLesson(last)?.questionId).toBe(LIVING_SHOWCASE[0].questionId);
    expect(nextLivingLesson('NOT_A_QUESTION')).toBeNull();
  });

  it('keeps "Watch another" and a chapter\'s lessons inside one grade', () => {
    for (const g of LIVING_GROUPS) {
      for (const l of g.lessons) {
        const next = nextLivingLesson(l.questionId);
        if (next) expect(gradeOfNode(next.node), l.questionId + ' → ' + next.questionId).toBe(gradeOfNode(l.node));
      }
    }
    expect(livingLessonsForNode('gr4_units').every((l) => l.node === 'gr4_units')).toBe(true);
    expect(livingLessonsForNode('gr4_units').length).toBeGreaterThan(0);
    const g4Flow = LIVING_GROUPS.find((g) => g.board === 'flow')!.lessons.filter((l) => gradeOfNode(l.node) === 4);
    expect(nextLivingLesson(g4Flow[g4Flow.length - 1].questionId)?.questionId).toBe(g4Flow[0].questionId);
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
