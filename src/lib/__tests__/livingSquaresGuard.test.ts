/**
 * Guard for the square and root board ('squares'): every Living lesson it served before
 * the board was extended (branch living-g5 at 4dc44d8) is still served, byte for byte.
 *
 * The fixture holds, for each Grade 5 question the app served with a squares scene at
 * 4dc44d8, a hash of the whole Living lesson as JSON (scene, intro, story, after,
 * solvedOps), exactly as livingLessonFor returns it. It was written once, before any
 * change to the board, with SQUARES_GUARD_WRITE=1; never rewrite it to make this pass.
 */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingSquaresServed.json');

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

/** Every Grade 5 question the squares board serves now, with a hash of its whole lesson. */
function servedBySquares(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const topic of getTopicsForGrade(5)) {
    const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`);
    if (!existsSync(file)) continue;
    const rows = JSON.parse(readFileSync(file, 'utf8')) as BankRow[];
    for (const row of rows) {
      const lesson = teachFor(row.id);
      if (!lesson) continue;
      const living = livingLessonFor(row.node ?? topic.id, row.id, lesson.beats, keyedText(row));
      if (!living || living.scene.board !== 'squares') continue;
      out[row.id] = createHash('sha256').update(JSON.stringify(living)).digest('hex').slice(0, 24);
    }
  }
  return out;
}

describe('squares board: scenes served at 4dc44d8 are unchanged', () => {
  it('every one is still served by the squares board, byte for byte', () => {
    const now = servedBySquares();
    if (process.env.SQUARES_GUARD_WRITE === '1') {
      mkdirSync(path.dirname(FIXTURE), { recursive: true });
      const sorted = Object.fromEntries(Object.keys(now).sort().map((k) => [k, now[k]]));
      writeFileSync(FIXTURE, JSON.stringify(sorted, null, 1) + '\n');
    }
    const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;
    // 112 (16 removed from the fixture by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(before).length).toBe(96);
    const lost = Object.keys(before).filter((id) => !(id in now));
    const changed = Object.keys(before).filter((id) => id in now && now[id] !== before[id]);
    expect(lost, 'no longer served by the squares board').toEqual([]);
    expect(changed, 'served differently').toEqual([]);
  }, 120000);
});
