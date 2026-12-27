import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { BOARDS, LIVING_NODES, boardOf, livingLessonFor } from '@/lib/living/registry';
import { livingPlan } from '@/lib/living/beats';
import { cursorsOf, frameAt } from '@/lib/living/scene';
import { teachFor } from '@/lib/teach/lookup';
import { barUnits, equalParts, partBoxes, scaleFor, tapeProblems, type TapeBar } from '@/lib/living/tape/layout';
import { q, ONE } from '@/lib/living/build/rational';

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

/** Find a question in data/bank by id (the gallery does the same). */
function findRow(id: string): { row: BankRow; node: string } | null {
  const root = path.join(process.cwd(), 'data', 'bank');
  const grade = /grade(\d)/.exec(id);
  const dirs = grade ? ['grade' + grade[1]] : ['grade4', 'grade5', 'grade6'];
  for (const dir of dirs) {
    const files = readdirSync(path.join(root, dir));
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const rows = JSON.parse(readFileSync(path.join(root, dir, file), 'utf8')) as BankRow[];
      const row = rows.find((r) => r.id === id);
      if (row) return { row, node: row.node ?? file.replace(/\.json$/, '') };
    }
  }
  return null;
}

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

describe('board registry', () => {
  it('board names are unique and every board serves a chapter', () => {
    const names = BOARDS.map((b) => b.board);
    expect(new Set(names).size).toBe(names.length);
    for (const b of BOARDS) expect(b.nodes.size, b.board).toBeGreaterThan(0);
  });

  it('LIVING_NODES is every chapter some board serves', () => {
    for (const b of BOARDS) for (const n of Array.from(b.nodes)) expect(LIVING_NODES.has(n)).toBe(true);
  });

  for (const b of BOARDS) {
    describe(b.board + ' samples', () => {
      it('has samples for the gallery', () => {
        expect(b.samples.length).toBeGreaterThan(0);
      });
      for (const id of b.samples) {
        it(id + ' makes a sound Living lesson', () => {
          const found = findRow(id);
          expect(found, id + ' is in the bank').not.toBeNull();
          if (!found) return;
          expect(b.nodes.has(found.node), id + ' is in a chapter the board serves').toBe(true);
          const lesson = teachFor(id);
          expect(lesson, id + ' has a lesson').toBeDefined();
          if (!lesson) return;
          const living = livingLessonFor(found.node, id, lesson.beats, keyed(found.row));
          expect(living, id + ' gets a scene').not.toBeNull();
          if (!living) return;
          expect(boardOf(living.scene)?.board).toBe(b.board);
          expect(b.problems(living.scene)).toEqual([]);
          // The plan the player runs: every scene frame is reachable, one beat per move.
          const plan = livingPlan(living);
          expect(plan.beats.length).toBe(plan.parts.length);
          const sceneBeats = plan.parts.filter((p) => p === 'scene').length;
          expect(sceneBeats).toBe(cursorsOf(living.scene).length);
          for (const c of cursorsOf(living.scene)) expect(frameAt(living.scene, c)).toBeDefined();
        });
      }
    });
  }

  it('a chapter no board serves gets nothing', () => {
    expect(livingLessonFor('gr5_no_such_chapter', 'X', [], '1')).toBeNull();
  });
});

describe('shared tape layout', () => {
  const thirds: TapeBar = {
    id: 'w',
    parts: [
      { id: 'p1', units: q(1, 3) },
      { id: 'p2', units: q(1, 3) },
      { id: 'p3', units: q(1, 3) },
    ],
  };

  it('lays equal parts out within a pixel of each other and ends exactly', () => {
    const boxes = partBoxes(thirds, 100);
    const widths = boxes.map((b) => b.w);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    expect(boxes[2].x + boxes[2].w).toBe(100);
    expect(boxes[1].x).toBe(boxes[0].x + boxes[0].w);
  });

  it('adds up exactly and knows equal parts', () => {
    expect(tapeProblems(thirds, ONE)).toEqual([]);
    expect(equalParts(thirds)).toBe(true);
    expect(barUnits(thirds)).toEqual(ONE);
  });

  it('finds broken bars', () => {
    const bad: TapeBar = { id: 'b', parts: [{ id: 'x', units: q(1, 2) }, { id: 'x', units: q(0) }] };
    const found = tapeProblems(bad, ONE);
    expect(found.some((p) => p.includes('used twice'))).toBe(true);
    expect(found.some((p) => p.includes('no size'))).toBe(true);
    expect(found.some((p) => p.includes('do not add up'))).toBe(true);
  });

  it('puts bars on one scale so the same size is the same length', () => {
    const long: TapeBar = { id: 'l', parts: [{ id: 'a', units: q(3) }, { id: 'b', units: q(2) }] };
    const short: TapeBar = { id: 's', parts: [{ id: 'c', units: q(3) }] };
    const px = scaleFor([long, short], 250);
    expect(px).toBe(50);
    expect(partBoxes(short, px)[0].w).toBe(partBoxes(long, px)[0].w);
  });
});
