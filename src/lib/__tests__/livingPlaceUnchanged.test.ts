import { createHash } from 'crypto';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { placeFromLesson, PLACE_NODES } from '@/lib/living/place/fromLesson';

/**
 * The guard for growing the place-value board: every Living lesson it made before the
 * "place digits" extension (29 Dec 2026, branch living-g5 at 096cdd4) must come out
 * byte for byte the same. The fixture holds a SHA-256 of each lesson's JSON (scene,
 * intro, story, ending), keyed by question id. A new shape may only add lessons for
 * questions that had none.
 *
 *   PLACE_SNAPSHOT_WRITE=1  rewrites the fixture (only ever from the commit before the
 *                           extension; never to make this test pass).
 */

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'place-lessons-before.json');

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function lessonHashes(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const node of Array.from(PLACE_NODES)) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[];
    for (const row of rows) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const living = placeFromLesson(row.id, lesson.beats, keyed(row));
      if (!living) continue;
      out[row.id] = createHash('sha256').update(JSON.stringify(living)).digest('hex');
    }
  }
  return out;
}

vi.setConfig({ testTimeout: 60_000 });

describe('place-value board: lessons made before the digits extension are unchanged', () => {
  const now = lessonHashes();

  if (process.env.PLACE_SNAPSHOT_WRITE === '1') {
    writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
  }

  it('the fixture exists and is not empty', () => {
    expect(existsSync(FIXTURE)).toBe(true);
    const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;
    expect(Object.keys(before).length).toBeGreaterThan(300);
  });

  it('every lesson made before is still made, byte for byte the same', () => {
    const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;
    const changed = Object.keys(before).filter((id) => now[id] !== before[id]);
    expect(changed).toEqual([]);
  });
});
