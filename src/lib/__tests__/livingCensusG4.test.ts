/**
 * The Living Maths census for Grade 4 (planning: design/living-maths/G4-PLAN.md).
 *
 * Two runs over every Grade 4 bank question and its "Explain it to me" lesson:
 *   - as the app serves it today: no board serves a Grade 4 topic yet, so nothing is served.
 *     This test fails the moment a Grade 4 topic enters a board's chapters, so switching
 *     Grade 4 on is always a deliberate change (update the expectation below with it);
 *   - as if each Grade 4 topic borrowed the Grade 5 chapters in scripts/living/personas.ts:
 *     what the boards we already have would serve, through every truth check and the
 *     keyed-answer match. Floors pin that count so board work for Grade 5 cannot quietly
 *     take Grade 4 coverage away (raise a floor when it grows; never lower one).
 *
 *   CENSUS_WRITE=1  also rewrites the generated part of design/living-maths/G4-CENSUS.md.
 *   CENSUS_DUMP=<file>  also writes every question with its board, borrowed chapter and
 *                   shape group as JSON (keep it outside the repo).
 *
 * No database, no model. Takes a few seconds.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { censusQuestions, censusTable, type CensusQuestion, type TopicCensus } from '../../../scripts/living/census';
import { buildAvailability } from '../../../scripts/living/availability';
import { classify } from '../../../scripts/living/classify';
import { G4_PERSONAS } from '../../../scripts/living/personas';
import { BEGIN, END, censusMarkdown } from '../../../scripts/living/report';

/** Would-serve per topic with borrowed chapters, 31 Dec 2026 (branch lm-g4-plan from world at 6df0bf8). */
const FLOORS: Record<string, number> = {
  gr4_numbers: 51,
  gr4_factors: 40,
  gr4_fractions: 51,
  gr4_operations: 145,
  gr4_decimals: 55,
  gr4_units: 43,
  gr4_algebra: 59,
  gr4_equations: 79,
  gr4_puzzles: 9,
  gr4_sequences: 43,
  gr4_time: 0,
  gr4_angles: 56,
  gr4_triangles: 25,
  gr4_quads: 64,
  gr4_circle: 2,
  gr4_data: 0,
  gr4_squares: 16,
  gr4_ratio: 28,
  gr4_ages: 22,
  gr4_counting: 0,
};

const DOC = path.join(process.cwd(), 'design', 'living-maths', 'G4-CENSUS.md');
const firstPersona = (node: string) => (G4_PERSONAS[node] ?? [node])[0];

describe('Living Maths census, Grade 4', () => {
  let today: TopicCensus[] = [];
  let qs: CensusQuestion[] = [];
  let table: TopicCensus[] = [];

  beforeAll(() => {
    today = censusTable(4, censusQuestions(4));
    qs = censusQuestions(4, { asIf: G4_PERSONAS });
    table = censusTable(4, qs);
  }, 120000);

  it('has a borrowed chapter and a floor for every Grade 4 topic', () => {
    const nodes = getTopicsForGrade(4).map((t) => t.id);
    expect(table.map((t) => t.node)).toEqual(nodes);
    expect(Object.keys(G4_PERSONAS).sort()).toEqual([...nodes].sort());
    expect(Object.keys(FLOORS).sort()).toEqual([...nodes].sort());
    for (const node of nodes) for (const p of G4_PERSONAS[node]) expect(p, node).toMatch(/^gr5_/);
  });

  it('serves no Grade 4 question today (Grade 4 is not switched on)', () => {
    for (const t of today) expect(t.served, t.node).toBe(0);
  });

  it('every Grade 4 question has an ordinary lesson', () => {
    for (const t of table) expect(t.withLesson, t.node).toBe(t.questions);
  });

  it('with borrowed chapters, no topic would serve fewer than its floor', () => {
    for (const t of table) expect(t.served, `${t.node} would serve`).toBeGreaterThanOrEqual(FLOORS[t.node]);
    for (const q of qs) if (q.board) expect(q.persona, q.id).toBeDefined();
  });

  it('the availability helper counts Grade 4 the same way', () => {
    const map = buildAvailability(4, qs);
    expect(map.grade).toBe(4);
    for (const t of table) {
      const s = map.topics[t.node].served;
      expect(s.real + s.ai + s.textbook, t.node).toBe(t.served);
    }
  });

  it('writes the census document only when asked', () => {
    const md = censusMarkdown(qs, table, { grade: 4, groupNode: firstPersona });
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
        JSON.stringify(qs.map((q) => ({ ...q, group: q.board ? null : classify({ ...q, node: firstPersona(q.node) }).id }))),
      );
    }
  });
});
