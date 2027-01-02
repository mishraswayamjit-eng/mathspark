/**
 * The Living Maths census for Grade 5 (planning for "Living Maths in every topic").
 *
 * For every Grade 5 topic: bank questions, questions with an ordinary lesson, and
 * questions livingLessonFor serves, by board. A normal run asserts floors only: no topic
 * may serve fewer questions than it did when the floors were set. Nothing is written.
 *
 *   CENSUS_WRITE=1  also rewrites the generated part of design/living-maths/G5-CENSUS.md
 *                   (between its census markers; the hand-written text around them stays).
 *   CENSUS_DUMP=<file>  also writes every question with its board and shape group as JSON,
 *                   for reading the groups by eye (keep it outside the repo).
 *
 * The whole census (3,336 lessons through every board) takes about 3 seconds.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { censusQuestions, censusTable, type CensusQuestion, type TopicCensus } from '../../../scripts/living/census';
import { classify, FAMILIES, groupsOf } from '../../../scripts/living/classify';
import { BEGIN, END, censusMarkdown } from '../../../scripts/living/report';

/** Served questions per topic on 29 Dec 2026 (branch notebook at 890a55c). Raise a floor when a board grows; never lower one. */
// Lowered on 2 Jan 2027 (Release 4.1b), the one other case a floor may go down: the questions
// themselves left Grade 5. scripts/fixes/g5_below_grade.py moved 169 below-grade questions to
// Grade 4 and retired 279 (design/G5-EXAM-LIKENESS.md section 3). Each topic's floor fell by exactly
// the number of those questions it served, and no question that stayed stopped being served
// (livingServedGuard): placevalue 209 -> 156, bodmas 209 -> 208, squares 136 -> 120,
// hcflcm 249 -> 158, equations 284 -> 282, fractions 260 -> 168, sequences 91 -> 78,
// variation 93 -> 90, percentage 248 -> 202, speed 136 -> 134, angles 154 -> 83, area 217 -> 171,
// counting 89 -> 86, measurement 65 -> 61.
const FLOORS: Record<string, number> = {
  gr5_placevalue: 156,
  gr5_operations1: 82,
  gr5_operations2: 90,
  gr5_divisibility: 45,
  gr5_integers: 64,
  gr5_bodmas: 208,
  gr5_squares: 120,
  gr5_hcflcm: 158,
  gr5_algebra: 74,
  gr5_equations: 282,
  gr5_fractions: 168,
  gr5_decimals: 91,
  gr5_sequences: 78,
  gr5_variation: 90,
  gr5_percentage: 202,
  // 59 until 31 Dec 2026, lowered on purpose (the one case a floor may go down): three money
  // ledger scenes stopped being served when every part of a bar had to carry its own value
  // (AIGEN 25704843, a62bebf7, 4dcb7702; see src/lib/__tests__/livingLedger.test.ts).
  // 56 until Jan 2027; raised by re-measuring after the G5B exam-level questions were added.
  // Area, angles, decimals, triangles, integers, interest, percentage and operations1 raised by
  // re-measuring after the G5C exam-level questions (round two, Jan 2027).
  // Profit & loss, interest and speed raised again on 2 Jan 2027 by the Living Maths depth round
  // (r41c-lm-g5-depth: reshaped exam lessons, the bar board's profit reader and interest round four,
  // the journey board's unit changes, crossings, return trips, samples, meetings), re-measured on
  // the merged tree with the G5C questions: profit & loss 94 -> 142, interest 131 -> 155, speed 89 -> 136.
  gr5_profitloss: 142,
  gr5_interest: 155,
  gr5_speed: 134,
  gr5_angles: 83,
  gr5_triangles: 63,
  gr5_area: 171,
  gr5_counting: 86,
  gr5_measurement: 61,
  gr5_mixed: 48,
};

const DOC = path.join(process.cwd(), 'design', 'living-maths', 'G5-CENSUS.md');

describe('Living Maths census, Grade 5', () => {
  let qs: CensusQuestion[] = [];
  let table: TopicCensus[] = [];

  beforeAll(() => {
    qs = censusQuestions(5);
    table = censusTable(5, qs);
  }, 120000);

  it('covers every Grade 5 topic, each with a floor', () => {
    const nodes = getTopicsForGrade(5).map((t) => t.id);
    expect(table.map((t) => t.node)).toEqual(nodes);
    expect(Object.keys(FLOORS).sort()).toEqual([...nodes].sort());
    for (const t of table) expect(t.questions, t.node).toBeGreaterThan(0);
  });

  it('no topic serves fewer questions than its floor', () => {
    for (const t of table) expect(t.served, `${t.node} served`).toBeGreaterThanOrEqual(FLOORS[t.node]);
  });

  it('a question is served only if it has a lesson, and by one board', () => {
    for (const q of qs) if (q.board) expect(q.beats, q.id).not.toBeNull();
    for (const t of table) expect(Object.values(t.byBoard).reduce((a, b) => a + b, 0)).toBe(t.served);
  });

  it('every unserved question falls in a group its chapter knows, and every family exists', () => {
    const families = new Set(FAMILIES.map((f) => f.id));
    for (const q of qs) {
      if (q.board) continue;
      const g = classify(q);
      expect(groupsOf(q.node).map((x) => x.id), q.id).toContain(g.id);
      if (g.family) expect(families.has(g.family), g.family).toBe(true);
    }
  });

  it('writes the census document only when asked', () => {
    const md = censusMarkdown(qs, table);
    expect(md).toContain('## 1. Coverage today');
    if (process.env.CENSUS_WRITE === '1') {
      const block = `${BEGIN}\n\n${md}\n\n${END}`;
      const old = existsSync(DOC) ? readFileSync(DOC, 'utf8') : '';
      const i = old.indexOf(BEGIN);
      const j = old.indexOf(END);
      const next = i >= 0 && j > i ? old.slice(0, i) + block + old.slice(j + END.length) : `# Living Maths: Grade 5 census\n\n${block}\n`;
      writeFileSync(DOC, next);
    }
    if (process.env.CENSUS_DUMP) {
      writeFileSync(process.env.CENSUS_DUMP, JSON.stringify(qs.map((q) => ({ ...q, group: q.board ? null : classify(q).id }))));
    }
  });
});
