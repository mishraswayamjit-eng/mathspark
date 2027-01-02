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
const FLOORS: Record<string, number> = {
  gr5_placevalue: 209,
  gr5_operations1: 70,
  gr5_operations2: 90,
  gr5_divisibility: 45,
  gr5_integers: 34,
  gr5_bodmas: 209,
  gr5_squares: 136,
  gr5_hcflcm: 248,
  gr5_algebra: 74,
  gr5_equations: 284,
  gr5_fractions: 260,
  gr5_decimals: 54,
  gr5_sequences: 91,
  gr5_variation: 93,
  gr5_percentage: 218,
  // 59 until 31 Dec 2026, lowered on purpose (the one case a floor may go down): three money
  // ledger scenes stopped being served when every part of a bar had to carry its own value
  // (AIGEN 25704843, a62bebf7, 4dcb7702; see src/lib/__tests__/livingLedger.test.ts).
  // 56 until Jan 2027; raised by re-measuring after the G5B exam-level questions were added.
  // 94 until 2 Jan 2027; raised when the exam lessons were reshaped and the bar board read cost prices by pieces.
  gr5_profitloss: 142,
  // 118 until 2 Jan 2027 (interest round four on the bar board, reshaped exam lessons).
  gr5_interest: 140,
  // 89 until 2 Jan 2027 (the journey board's unit changes, crossings, return trips, samples, meetings).
  gr5_speed: 136,
  gr5_angles: 121,
  gr5_triangles: 29,
  gr5_area: 176,
  gr5_counting: 89,
  gr5_measurement: 64,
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
