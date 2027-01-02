/**
 * Guard for the factor tree board ('factors'): every Living lesson it served before the
 * board was extended (branch living-g5 at 096cdd4) is still served, byte for byte.
 *
 * The fixture holds, for each Grade 5 question the app served with a factors scene at
 * 096cdd4, a hash of the whole Living lesson as JSON (scene, intro, story, after,
 * solvedOps), exactly as livingLessonFor returns it, together with the board geometry the
 * view draws it with (factorLayout for trees and the Venn, digitLayout for digit tests).
 * It was written once, before any change to the board, with FACTORS_GUARD_WRITE=1; never
 * rewrite it to make this pass.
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
import type { FactorScene } from '@/lib/living/factors/types';
import type { DigitScene } from '@/lib/living/factors/digitTypes';
import { rowsLayout } from '@/lib/living/factors/rowsLayout';
import type { RowsScene } from '@/lib/living/factors/rowsTypes';

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingFactorsServed.json');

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

/** Every Grade 5 question the factor board serves now, with a hash of its whole lesson and geometry. */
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
      const scene = living.scene as unknown as FactorScene | DigitScene | RowsScene;
      // Prime rows came after the fixture: none of them is in it.
      const layout = scene.goal === 'digits' ? digitLayout(scene as DigitScene) : scene.goal === 'rows' ? rowsLayout(scene as RowsScene) : factorLayout(scene as FactorScene);
      out[row.id] = createHash('sha256').update(JSON.stringify({ living, layout })).digest('hex').slice(0, 24);
    }
  }
  return out;
}

describe('factor board: scenes served at 096cdd4 are unchanged', () => {
  it('every one is still served by the factor board, byte for byte', () => {
    const now = servedByFactors();
    if (process.env.FACTORS_GUARD_WRITE === '1') {
      mkdirSync(path.dirname(FIXTURE), { recursive: true });
      const sorted = Object.fromEntries(Object.keys(now).sort().map((k) => [k, now[k]]));
      writeFileSync(FIXTURE, JSON.stringify(sorted, null, 1) + '\n');
    }
    const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;
    // 245 (91 removed from the fixture by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(before).length).toBe(154);
    const lost = Object.keys(before).filter((id) => !(id in now));
    const changed = Object.keys(before).filter((id) => id in now && now[id] !== before[id]);
    expect(lost, 'no longer served by the factor board').toEqual([]);
    expect(changed, 'served differently').toEqual([]);
  }, 120000);
});
