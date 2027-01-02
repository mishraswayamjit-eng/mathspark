/**
 * Second guard for the factor tree board ('factors'): every Living lesson it served on
 * branch living-g5 at 8143986 (trees and Venn, digit tests and prime rows), before the
 * multiples strip and the sieve were added, is still served, byte for byte.
 *
 * The fixture holds, for each Grade 5 question served with a factors scene at 8143986, a
 * hash of the whole Living lesson as JSON (scene, intro, story, after, solvedOps), exactly
 * as livingLessonFor returns it, together with the board geometry the view draws it with.
 * It was written once, before any change, with FACTORS_GUARD_ALL_WRITE=1; never rewrite it
 * to make this pass. (livingFactorsGuard.test.ts pins the older set, at 096cdd4.)
 */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';
import { factorLayout } from '@/lib/living/factors/layout';
import { digitLayout } from '@/lib/living/factors/digitLayout';
import { rowsLayout } from '@/lib/living/factors/rowsLayout';
import type { FactorScene } from '@/lib/living/factors/types';
import type { DigitScene } from '@/lib/living/factors/digitTypes';
import type { RowsScene } from '@/lib/living/factors/rowsTypes';

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingFactorsServedAll.json');
const PINNED_GOALS = new Set(['hcf', 'lcm', 'digits', 'rows']);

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

/** Every Grade 5 question the factor board serves now with one of the pinned scene kinds, hashed. */
function servedByFactors(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const topic of getTopicsForGrade(5)) {
    const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`);
    if (!existsSync(file)) continue;
    const rows = JSON.parse(readFileSync(file, 'utf8')) as BankRow[];
    for (const row of rows) {
      const lesson = teachFor(row.id);
      if (!lesson) continue;
      const living = livingLessonFor(row.node ?? topic.id, row.id, lesson.beats, keyedText(row));
      if (!living || living.scene.board !== 'factors') continue;
      const scene = living.scene as unknown as { goal: string };
      if (!PINNED_GOALS.has(scene.goal)) continue;
      const layout = scene.goal === 'digits' ? digitLayout(scene as unknown as DigitScene)
        : scene.goal === 'rows' ? rowsLayout(scene as unknown as RowsScene)
        : factorLayout(scene as unknown as FactorScene);
      out[row.id] = createHash('sha256').update(JSON.stringify({ living, layout })).digest('hex').slice(0, 24);
    }
  }
  return out;
}

describe('factor board: scenes served at 8143986 are unchanged', () => {
  it('every one is still served by the factor board, byte for byte', () => {
    const now = servedByFactors();
    if (process.env.FACTORS_GUARD_ALL_WRITE === '1') {
      mkdirSync(path.dirname(FIXTURE), { recursive: true });
      const sorted = Object.fromEntries(Object.keys(now).sort().map((k) => [k, now[k]]));
      writeFileSync(FIXTURE, JSON.stringify(sorted, null, 1) + '\n');
    }
    const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;
    // 266 (91 removed from the fixture by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(before).length).toBe(175);
    const lost = Object.keys(before).filter((id) => !(id in now));
    const changed = Object.keys(before).filter((id) => id in now && now[id] !== before[id]);
    expect(lost, 'no longer served by the factor board').toEqual([]);
    expect(changed, 'served differently').toEqual([]);
  }, 120000);
});
