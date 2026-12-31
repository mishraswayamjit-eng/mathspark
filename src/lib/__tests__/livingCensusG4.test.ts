/**
 * The Living Maths census for Grade 4 (design/living-maths/G4-PLAN.md).
 *
 * Two runs over every Grade 4 bank question and its "Explain it to me" lesson:
 *   - with the default switches (LIVING_GRADES unset, so Grade 5 only): nothing is served.
 *     This test fails the moment Grade 4 is served by default, so switching Grade 4 on is
 *     always a deliberate change (update the expectation below with it);
 *   - with Grade 4 open (LIVING_GRADES=5,4): each Grade 4 topic borrows the boards of the
 *     Grade 5 chapters in src/lib/living/borrowed.ts, through every truth check and the
 *     keyed-answer match. Floors pin that count so board work for Grade 5 cannot quietly
 *     take Grade 4 coverage away (raise a floor when it grows; never lower one).
 *
 *   CENSUS_WRITE=1  also rewrites the generated part of design/living-maths/G4-CENSUS.md.
 *   LIVING_MAP_WRITE=1  also rewrites src/data/livingAvailabilityG4.json (the Grade 4
 *                   availability map the screens read once Grade 4 is switched on).
 *   CENSUS_DUMP=<file>  also writes every question with its board, borrowed chapter and
 *                   shape group as JSON (keep it outside the repo).
 *
 * No database, no model. Takes a few seconds.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import { BORROWED_CHAPTERS, borrowedChapters } from '@/lib/living/borrowed';
import { DEFAULT_LIVING_GRADES } from '@/lib/living/grades';
import { numbersIn } from '@/lib/living/lessonParts';
import { BOARDS, LIVING_NODES, boardOf, livingLessonFor, livingServesNode } from '@/lib/living/registry';
import type { AvailabilityFile } from '@/lib/livingAvailability';
import { censusQuestions, censusTable, type CensusQuestion, type TopicCensus } from '../../../scripts/living/census';
import { buildAvailability } from '../../../scripts/living/availability';
import { classify } from '../../../scripts/living/classify';
import { BEGIN, END, censusMarkdown } from '../../../scripts/living/report';

/** Served per topic with Grade 4 open, 31 Dec 2026 (branch lm-g4-plan from world at 6df0bf8). */
const FLOORS: Record<string, number> = {
  gr4_numbers: 64,
  gr4_factors: 81,
  gr4_fractions: 89,
  gr4_operations: 168,
  gr4_decimals: 65,
  gr4_units: 47,
  gr4_algebra: 73,
  gr4_equations: 109,
  gr4_puzzles: 17,
  gr4_sequences: 65,
  gr4_time: 0,
  gr4_angles: 61,
  gr4_triangles: 55,
  gr4_quads: 76,
  gr4_circle: 31,
  gr4_data: 8,
  gr4_squares: 27,
  gr4_ratio: 32,
  gr4_ages: 34,
  gr4_counting: 5,
};

/** Grade 4 served with Grade 4 open: the plan's measured total. */
const TOTAL_FLOOR = 1107;

const OPEN = [4, 5] as const;
const DOC = path.join(process.cwd(), 'design', 'living-maths', 'G4-CENSUS.md');
const MAP = path.join(process.cwd(), 'src', 'data', 'livingAvailabilityG4.json');
const firstBorrowed = (node: string) => (borrowedChapters(node)[0] ?? node);

const savedGrades = process.env.LIVING_GRADES;
const savedMaths = process.env.LIVING_MATHS;
afterEach(() => {
  if (savedGrades === undefined) delete process.env.LIVING_GRADES;
  else process.env.LIVING_GRADES = savedGrades;
  if (savedMaths === undefined) delete process.env.LIVING_MATHS;
  else process.env.LIVING_MATHS = savedMaths;
});

describe('Living Maths census, Grade 4', () => {
  let today: TopicCensus[] = [];
  let qs: CensusQuestion[] = [];
  let table: TopicCensus[] = [];

  beforeAll(() => {
    today = censusTable(4, censusQuestions(4, { grades: DEFAULT_LIVING_GRADES }));
    qs = censusQuestions(4, { grades: OPEN });
    table = censusTable(4, qs);
    if (process.env.LIVING_MAP_WRITE === '1') writeFileSync(MAP, JSON.stringify(buildAvailability(4, qs), null, 2) + '\n');
  }, 120000);

  it('has borrowed Grade 5 chapters and a floor for every Grade 4 topic', () => {
    const nodes = getTopicsForGrade(4).map((t) => t.id);
    expect(table.map((t) => t.node)).toEqual(nodes);
    expect(Object.keys(BORROWED_CHAPTERS).sort()).toEqual([...nodes].sort());
    expect(Object.keys(FLOORS).sort()).toEqual([...nodes].sort());
    for (const node of nodes) {
      expect(borrowedChapters(node).length, node).toBeGreaterThan(0);
      for (const p of borrowedChapters(node)) {
        expect(p, node).toMatch(/^gr5_/);
        expect(LIVING_NODES.has(p), `${node} borrows ${p}, which a board serves`).toBe(true);
      }
    }
    // Every board's own chapter is a Grade 5 chapter, and none is borrowed by itself.
    for (const n of Array.from(LIVING_NODES)) {
      expect(n).toMatch(/^gr5_/);
      expect(borrowedChapters(n)).toEqual([]);
    }
  });

  it('with the default switches, serves no Grade 4 question', () => {
    delete process.env.LIVING_GRADES;
    delete process.env.LIVING_MATHS;
    for (const t of today) expect(t.served, t.node).toBe(0);
    for (const t of censusTable(4, censusQuestions(4))) expect(t.served, t.node).toBe(0);
    for (const t of getTopicsForGrade(4)) expect(livingServesNode(t.id), t.id).toBe(false);
  });

  it('every Grade 4 question has an ordinary lesson', () => {
    for (const t of table) expect(t.withLesson, t.node).toBe(t.questions);
  });

  it('with LIVING_GRADES=5,4, serves the measured questions (no topic below its floor)', () => {
    process.env.LIVING_GRADES = '5,4';
    delete process.env.LIVING_MATHS;
    const viaSwitch = censusTable(4, censusQuestions(4));
    expect(viaSwitch).toEqual(table);
    for (const t of table) expect(t.served, `${t.node} served`).toBeGreaterThanOrEqual(FLOORS[t.node]);
    expect(table.reduce((a, t) => a + t.served, 0)).toBeGreaterThanOrEqual(TOTAL_FLOOR);
    for (const t of getTopicsForGrade(4)) expect(livingServesNode(t.id), t.id).toBe(borrowedChapters(t.id).length > 0);
    // LIVING_MATHS=off still wins.
    process.env.LIVING_MATHS = 'off';
    for (const t of censusTable(4, censusQuestions(4))) expect(t.served, t.node).toBe(0);
  });

  it('every served Grade 4 scene passes its board’s truth checks and is the borrowed chapter’s own scene', () => {
    let checked = 0;
    for (const q of qs) {
      if (!q.board || !q.beats) continue;
      expect(q.persona, q.id).toBeDefined();
      const chapter = q.persona as string;
      expect(borrowedChapters(q.node), q.id).toContain(chapter);
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      expect(lesson, q.id).not.toBeNull();
      if (!lesson) continue;
      const board = boardOf(lesson.scene);
      expect(board?.board, q.id).toBe(q.board);
      expect(board ? board.problems(lesson.scene) : ['no board'], q.id).toEqual([]);
      // Borrowing changes only which boards are tried: the scene is exactly what the Grade 5
      // chapter's boards make for this lesson and keyed answer (where the keyed-answer match lives).
      const own = livingLessonFor(chapter, q.id, q.beats, q.keyed, [5]);
      expect(own, q.id).toEqual(lesson);
      // And no Grade 4 scene is served without Grade 4 open.
      expect(livingLessonFor(q.node, q.id, q.beats, q.keyed, [5]), q.id).toBeNull();
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(TOTAL_FLOOR);
  });

  it('a served Grade 4 scene either reaches a number of the keyed answer or hands back to the lesson’s ending', () => {
    const offenders: string[] = [];
    for (const q of qs) {
      if (!q.board || !q.beats) continue;
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, OPEN);
      if (!lesson || lesson.after.length > 0) continue;
      const want = numbersIn(q.keyed);
      if (want.length === 0) continue;
      const shown = new Set(numbersIn(JSON.stringify(lesson.scene).replace(/\\"/g, ' ')));
      if (!want.some((n) => shown.has(n))) offenders.push(`${q.id}: keyed ${q.keyed}`);
    }
    expect(offenders).toEqual([]);
  });

  it('the availability map counts Grade 4 the same way, and its file matches (else LIVING_MAP_WRITE=1)', () => {
    const map = buildAvailability(4, qs);
    expect(map.grade).toBe(4);
    for (const t of table) {
      const s = map.topics[t.node].served;
      expect(s.real + s.ai + s.textbook, t.node).toBe(t.served);
    }
    const onDisk = JSON.parse(readFileSync(MAP, 'utf8')) as AvailabilityFile;
    expect(onDisk).toEqual(map);
  });

  it('borrowing never reaches a board outside the registry', () => {
    const names = new Set(BOARDS.map((b) => b.board));
    for (const q of qs) if (q.board) expect(names.has(q.board), q.id).toBe(true);
    for (const q of qs) if (q.board) expect(teachFor(q.id), q.id).toBeDefined();
  });

  it('writes the census document only when asked', () => {
    const md = censusMarkdown(qs, table, { grade: 4, groupNode: firstBorrowed });
    expect(md).toContain('## 1. Coverage today');
    expect(md).toContain('**All Grade 4**');
    if (process.env.CENSUS_WRITE === '1') {
      const block = `${BEGIN}\n\n${md}\n\n${END}`;
      const old = existsSync(DOC) ? readFileSync(DOC, 'utf8') : '';
      const i = old.indexOf(BEGIN);
      const j = old.indexOf(END);
      const next = i >= 0 && j > i ? old.slice(0, i) + block + old.slice(j + END.length) : `# Living Maths: Grade 4 census\n\n${block}\n`;
      writeFileSync(DOC, next);
    }
    if (process.env.CENSUS_DUMP) {
      writeFileSync(
        process.env.CENSUS_DUMP,
        JSON.stringify(qs.map((q) => ({ ...q, group: q.board ? null : classify({ ...q, node: firstBorrowed(q.node) }).id }))),
      );
    }
  });
});
