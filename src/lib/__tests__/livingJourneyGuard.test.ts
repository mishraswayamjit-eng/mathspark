import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { JOURNEY_NODES, journeyFromLesson } from '@/lib/living/journey/fromLesson';
import { BOARD_W, journeyLayout } from '@/lib/living/journey/board';
import { READ_PAIR_TYPE, pairLayout } from '@/lib/living/journey/pair';

/**
 * Every scene the journey board served before its third round (30 Dec 2026, branch living-g5 at
 * 8eae29d) must stay exactly as it was: the same lesson (intro, scene, after) and the same phone
 * geometry (the road and clock strip, or the two movers' lanes). One hash per question; a scene
 * changed on purpose is listed in CHANGED with its reason.
 *
 *   JOURNEY_SNAPSHOT_WRITE=1  rewrites the fixture (only ever from the old code).
 */

const FIXTURE = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingJourneyServed.json');
const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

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
  for (const node of Array.from(JOURNEY_NODES)) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankQuestion[];
    for (const q of rows) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      const living = journeyFromLesson(q.id, lesson.beats, correctText(q));
      if (!living) continue;
      const layout = living.scene.pair ? pairLayout(living.scene) : journeyLayout(living.scene);
      const text = JSON.stringify({ living, layout });
      out[q.id] = createHash('sha256').update(text).digest('hex').slice(0, 20);
    }
  }
  return out;
}

describe('journey board: every scene served before is unchanged', () => {
  const now = servedHashes();

  if (process.env.JOURNEY_SNAPSHOT_WRITE === '1') {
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
    for (const id of Object.keys(CHANGED)) expect(now[id], id).not.toBe(before[id]);
  });

  it('counts what it held', () => {
    // 50 (2 removed from the fixture by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(before).length).toBeGreaterThanOrEqual(48);
  });
});

describe('two movers: every word drawn at reading size', () => {
  it('the drawn type is never under the label type token (design/tokens.json typography.label, 15px)', () => {
    const tokens = JSON.parse(readFileSync(path.join(process.cwd(), 'design', 'tokens.json'), 'utf8')) as {
      typography: { label: { $value: { fontSize: string } } };
    };
    const floor = parseInt(tokens.typography.label.$value.fontSize, 10);
    for (const px of [READ_PAIR_TYPE.px, READ_PAIR_TYPE.cardPx, READ_PAIR_TYPE.ledgerPx]) expect(px).toBeGreaterThanOrEqual(floor);
    // A row holds its words: labels and ladder lines fit their rows, a brace total fits under its brace.
    expect(READ_PAIR_TYPE.labelRow - 2).toBeGreaterThanOrEqual(READ_PAIR_TYPE.px);
    expect(READ_PAIR_TYPE.ledgerRow - 4).toBeGreaterThanOrEqual(READ_PAIR_TYPE.ledgerPx);
    expect(READ_PAIR_TYPE.legendRow).toBeGreaterThanOrEqual(READ_PAIR_TYPE.px);
    expect(READ_PAIR_TYPE.braceH - 15).toBeGreaterThanOrEqual(READ_PAIR_TYPE.px);
    // Character widths grow with the type (the checked board's 12px labels are 7.2 a character).
    expect(READ_PAIR_TYPE.charPx).toBeGreaterThanOrEqual((7.2 * READ_PAIR_TYPE.px) / 12);
    expect(READ_PAIR_TYPE.ledgerCharPx).toBeGreaterThanOrEqual((8 * READ_PAIR_TYPE.ledgerPx) / 13);
  });

  it('every served two-mover scene lays out at reading size with every label placed and nothing too wide', () => {
    let n = 0;
    for (const node of Array.from(JOURNEY_NODES)) {
      const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankQuestion[];
      for (const q of rows) {
        const lesson = LESSONS[q.id];
        if (!lesson) continue;
        const living = journeyFromLesson(q.id, lesson.beats, correctText(q));
        if (!living?.scene.pair) continue;
        n++;
        const read = pairLayout(living.scene, READ_PAIR_TYPE);
        expect(read.problems, q.id).toEqual([]);
        const checked = pairLayout(living.scene);
        // The same strips: only the words' room changes.
        expect(read.pieces, q.id).toEqual(checked.pieces);
        expect(Array.from(read.clock.entries()), q.id).toEqual(Array.from(checked.clock.entries()));
        for (const p of [...read.aLabels, ...read.bLabels, ...read.timeLabels]) {
          expect(p.x >= 0 && p.x + p.w <= BOARD_W, `${q.id} ${p.slot}`).toBe(true);
        }
      }
    }
    expect(n).toBeGreaterThan(0);
  });
});
