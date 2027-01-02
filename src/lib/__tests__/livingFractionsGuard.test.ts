/**
 * Guard for the fractions board's extension (Dec 2026): every Living lesson the app served
 * in gr5_fractions before the extension (branch living-g5 at 7ed11ed, 220 questions) must
 * come out byte for byte the same. The fixture holds a SHA-256 of each served lesson's JSON
 * (scene, intro, story, after, solvedOps), taken before any board file was edited.
 *
 *   FRACTIONS_GUARD_WRITE=1  rewrites the fixture (only ever from the commit it pins).
 *
 * The fractions board serves gr5_fractions only (FRACTIONS_NODES), so this is every scene it
 * makes. Reads data/bank and the offline lessons; no database, no model.
 */

import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';
import { FRACTIONS_NODES } from '@/lib/living/fractions/fromLesson';

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'fractionsServed.json');
const NODE = 'gr5_fractions';

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

/** Every served lesson in the chapter, hashed. */
function servedHashes(): Record<string, string> {
  const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${NODE}.json`), 'utf8')) as BankRow[];
  const out: Record<string, string> = {};
  for (const row of rows) {
    const lesson = teachFor(row.id);
    if (!lesson) continue;
    const living = livingLessonFor(row.node ?? NODE, row.id, lesson.beats, keyedText(row));
    if (!living) continue;
    out[row.id] = createHash('sha256').update(JSON.stringify(living)).digest('hex');
  }
  return out;
}

describe('fractions board: scenes served before the extension are unchanged', () => {
  it('serves only gr5_fractions', () => {
    expect(Array.from(FRACTIONS_NODES)).toEqual([NODE]);
  });

  it('every scene served at 7ed11ed is byte for byte the same', () => {
    const now = servedHashes();
    if (process.env.FRACTIONS_GUARD_WRITE === '1') writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
    const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;
    // 220 (92 removed from the fixture by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(before).length).toBe(128);
    const changed = Object.keys(before).filter((id) => now[id] !== before[id]);
    expect(changed).toEqual([]);
  }, 60000);
});
