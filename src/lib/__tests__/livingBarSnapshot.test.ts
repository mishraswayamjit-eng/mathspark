import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { barFromLesson } from '@/lib/living/bar/fromLesson';
import { barLayout, ledgerLines } from '@/lib/living/bar/board';
import { barStageLayout } from '@/components/living/bar/stageLayout';

/**
 * Every scene the bar board served before the money and mixed recipes (29 Dec 2026, branch
 * living-g5 at b1368d0) must stay exactly as it was: the same lesson (intro, scene, after),
 * the same phone geometry and the same stage geometry at three stage sizes. The fixture holds
 * one hash per question; a scene that changes on purpose is listed in CHANGED with its reason.
 *
 *   BAR_SNAPSHOT_WRITE=1  rewrites the fixture (only ever from the old code).
 */

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingBarServed.json');
const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
/** The chapters the bar board served before (gr5_mixed came later). */
const OLD_NODES = ['gr5_percentage', 'gr5_variation', 'gr5_measurement', 'gr5_interest', 'gr5_profitloss', 'gr5_speed'];
const ROOMS = [
  { w: 600, h: 400, capped: false },
  { w: 830, h: 530, capped: true },
  { w: 1100, h: 600, capped: true },
];

/** Scenes changed on purpose since the fixture was made, with the reason. */
const CHANGED: Record<string, string> = {};

interface BankQuestion {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function servedHashes(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const node of OLD_NODES) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankQuestion[];
    for (const q of rows) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      const living = barFromLesson(q.id, lesson.beats, correctText(q));
      if (!living) continue;
      const layout = barLayout(living.scene);
      const ledger = ledgerLines(living.scene);
      const stages = ROOMS.map((room) => {
        const st = barStageLayout(living.scene, layout, ledger, room);
        return { ...st, spans: Array.from(st.spans) };
      });
      const text = JSON.stringify({ living, layout, stages });
      out[q.id] = createHash('sha256').update(text).digest('hex').slice(0, 20);
    }
  }
  return out;
}

describe('bar board: every scene served before is unchanged', () => {
  const now = servedHashes();

  if (process.env.BAR_SNAPSHOT_WRITE === '1') {
    writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
  }
  const before = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, string>;

  it('still serves every question it served', () => {
    const lost = Object.keys(before).filter((id) => !(id in now));
    expect(lost).toEqual([]);
  });

  it('draws each of them byte for byte as before (or is listed as changed on purpose)', () => {
    const changed = Object.keys(before).filter((id) => id in now && now[id] !== before[id] && !(id in CHANGED));
    expect(changed).toEqual([]);
    // A listed change really is a change (otherwise the list is stale).
    for (const id of Object.keys(CHANGED)) expect(now[id], id).not.toBe(before[id]);
  });

  it('counts what it held', () => {
    expect(Object.keys(before).length).toBeGreaterThanOrEqual(327);
  });
});
