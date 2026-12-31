/**
 * Grade 5's Living Maths outputs, byte for byte (design/living-maths/G4-PLAN.md, Phase 0):
 * the per-grade switch and Grade 4's borrowed chapters must not move a single byte of what
 * Grade 5 is counted to serve. With the default switches, the census document's generated
 * block and the availability file are regenerated here exactly as CENSUS_WRITE=1 and
 * LIVING_MAP_WRITE=1 would write them, and compared with the committed files as text.
 * Opening Grade 4 (LIVING_GRADES=5,4) must not change them either.
 *
 * When a Grade 5 board legitimately grows, regenerate both files with the write flags (see
 * livingCensus.test.ts and livingAvailability.test.ts); this test then passes again.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { censusQuestions, censusTable } from '../../../scripts/living/census';
import { buildAvailability } from '../../../scripts/living/availability';
import { BEGIN, END, censusMarkdown } from '../../../scripts/living/report';

const CENSUS_DOC = path.join(process.cwd(), 'design', 'living-maths', 'G5-CENSUS.md');
const MAP = path.join(process.cwd(), 'src', 'data', 'livingAvailability.json');

/** What the two write flags would put on disk for Grade 5 with these grades open. */
function written(grades: readonly number[]): { block: string; map: string } {
  const qs = censusQuestions(5, { grades });
  const table = censusTable(5, qs);
  return {
    block: `${BEGIN}\n\n${censusMarkdown(qs, table)}\n\n${END}`,
    map: JSON.stringify(buildAvailability(5, qs), null, 2) + '\n',
  };
}

describe('Grade 5 Living Maths outputs are byte-identical', () => {
  const doc = readFileSync(CENSUS_DOC, 'utf8');
  const committedBlock = doc.slice(doc.indexOf(BEGIN), doc.indexOf(END) + END.length);
  const committedMap = readFileSync(MAP, 'utf8');

  it('with the default switches', () => {
    const now = written([5]);
    expect(committedBlock.length).toBeGreaterThan(1000);
    expect(now.block === committedBlock).toBe(true);
    expect(now.map === committedMap).toBe(true);
  }, 120000);

  it('with Grade 4 open as well', () => {
    const now = written([4, 5]);
    expect(now.block === committedBlock).toBe(true);
    expect(now.map === committedMap).toBe(true);
  }, 120000);
});
