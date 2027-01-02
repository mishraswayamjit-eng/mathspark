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
import { g4GateProblems } from '@/lib/living/g4Gate';
import { BOARDS, LIVING_NODES, boardOf, livingLessonFor, livingLessonInChapter, livingServesNode } from '@/lib/living/registry';
import type { AvailabilityFile } from '@/lib/livingAvailability';
import { censusQuestions, censusTable, type CensusQuestion, type TopicCensus } from '../../../scripts/living/census';
import { buildAvailability } from '../../../scripts/living/availability';
import { classify } from '../../../scripts/living/classify';
import { BEGIN, END, censusMarkdown } from '../../../scripts/living/report';

/**
 * Served per topic with Grade 4 open, re-measured 1 Jan 2027 with the Grade 4 gate
 * (src/lib/living/g4Gate.ts: Grade 4 words, no negative numbers, a hand-back has at least
 * two steps of working, the place board never animates only the last sum). The gate was a
 * deliberate cut from the 31 Dec 2026 count (1,107) to 947 (and 2 more when a fraction turned
 * into a decimal first counted as worked out); the place and ladder extensions and the
 * gr5_operations1 borrowing for Time, Data and Counting of the same round brought it to 977.
 * Raised 1 Jan 2027 to the counts after the 923 authored questions (G4B_, G4_C_, G4D_), measured
 * with the gate in place: 1,646 served (977 of the older questions, unchanged, and 669 new).
 * The time board (clocks and calendars, through gr5_measurement) then brought Time from 8 to 89: 1,727.
 * Raised 2 Jan 2027 (Release 4.1b) after 169 below-grade Grade 5 questions moved to Grade 4
 * (scripts/fixes/g5_below_grade.py; they keep their ids, src/lib/living/movedToGrade4.ts): 157 of
 * them served, through the same gate and truth checks, and nothing served before was lost: 1,884.
 * Raised 2 Jan 2027 (r43-lm-g4): a board with several ways of teaching may pass over one the
 * Grade 4 gate refuses and offer its next (LessonAccept in src/lib/living/registry.ts; Grade 4 only):
 * +6 (squares from their perimeter on the geometry board): 1,890.
 * Then board extensions for Grade 4 lessons, each tried only for Grade 4 questions after every
 * existing reader (geometry: the lesson's own next lines after the stage, sides back from a perimeter or
 * an area; unit ladder: joins, splits, two rungs; factors: HCF × LCM, factor pairs; squares: a root from
 * a sum of squares; place: chains of written sums; expressions: sign boxes, options with values, the
 * lesson's steps joined; counting: pairs; bar: a missing part) and gr4_equations borrowing
 * gr5_algebra: 2,074 (map 2,056 of 3,143). Nothing served before was lost or changed.
 * Raise a floor when it grows; lower one only with a gate change like that one, said here.
 */
const FLOORS: Record<string, number> = {
  gr4_numbers: 142,
  gr4_factors: 169,
  gr4_fractions: 132,
  gr4_operations: 232,
  gr4_decimals: 76,
  gr4_units: 81,
  gr4_algebra: 103,
  gr4_equations: 143,
  gr4_puzzles: 70,
  gr4_sequences: 107,
  gr4_time: 90,
  gr4_angles: 126,
  gr4_triangles: 103,
  gr4_quads: 156,
  gr4_circle: 64,
  gr4_data: 34,
  gr4_squares: 75,
  gr4_ratio: 56,
  gr4_ages: 55,
  gr4_counting: 60,
};

/** Grade 4 served with Grade 4 open (1 Jan 2027, with the Grade 4 gate; 977 before the authored questions, 1,646 before the time board, 1,727 before the moved Grade 5 questions). */
const TOTAL_FLOOR = 2074;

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
      // chapter's boards make for this lesson and keyed answer (where the keyed-answer match lives),
      // with the Grade 4 gate on top.
      const own = livingLessonInChapter(chapter, q.id, q.beats, q.keyed, { grade4: true });
      expect(own, q.id).toEqual(lesson);
      expect(g4GateProblems(lesson, q.beats), q.id).toEqual([]);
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
