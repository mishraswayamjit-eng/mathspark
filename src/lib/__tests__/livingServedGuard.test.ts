import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';

/**
 * Opening a board to another chapter (the mixed and speed round, 30 Dec 2026, branch living-g5 at
 * 8eae29d) must take nothing away: every Grade 5 question served before is still served, by the
 * same board. In the two chapters this round works on (gr5_mixed, gr5_speed) the whole Living
 * lesson must also be byte for byte the same.
 *
 *   SERVED_SNAPSHOT_WRITE=1  rewrites the fixture (only ever from the old code).
 */

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingServedBoards.json');
const WHOLE = new Set(['gr5_mixed', 'gr5_speed']);

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

/** id → board, or board:hash in the two chapters held whole. */
function served(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const topic of getTopicsForGrade(5)) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`), 'utf8')) as BankRow[];
    for (const row of rows) {
      const node = row.node ?? topic.id;
      const lesson = teachFor(row.id);
      if (!lesson) continue;
      const living = livingLessonFor(node, row.id, lesson.beats, keyedText(row));
      if (!living) continue;
      const board = living.scene.board ?? 'flow';
      out[row.id] = WHOLE.has(node) ? `${board}:${createHash('sha256').update(JSON.stringify(living)).digest('hex').slice(0, 20)}` : board;
    }
  }
  return out;
}

describe('every Grade 5 question served before is served by the same board', () => {
  const now = served();
  if (process.env.SERVED_SNAPSHOT_WRITE === '1') writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
  const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;

  it('loses none', () => {
    expect(Object.keys(before).filter((id) => !(id in now))).toEqual([]);
  });

  it('keeps each on its board (and, in mixed and speed, the whole lesson)', () => {
    expect(Object.keys(before).filter((id) => id in now && now[id] !== before[id])).toEqual([]);
  });

  it('counts what it held', () => {
    // 2668 until 31 Dec 2026. Three ledger scenes left the fixture then, on purpose: a part of a
    // money bar may no longer be drawn without its own value, and theirs cannot all be written
    // on a phone (AIGEN 25704843, a62bebf7, 4dcb7702; src/lib/__tests__/livingLedger.test.ts).
    // 2665 (443 removed from the fixture by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(before).length).toBeGreaterThanOrEqual(2222);
  });
});
