import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { cursorsOf } from '@/lib/living/scene';
import { placeFromLesson, PLACE_NODES } from '@/lib/living/place/fromLesson';
import { placeLayout } from '@/lib/living/place/layout';
import { peekingRows, placeCamera, placeExtras, placeObstacles, zoomOnRight, type Rect } from '@/lib/living/place/stage';
import { placeBoardAt, type PlaceScene } from '@/lib/living/place/types';

/**
 * The stage on a phone: the counters close-up and the badge never cover a digit, a sign,
 * a mark or an answer line, and no row peeks in as a sliver at the window's edge.
 */

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function scenes(): Array<{ id: string; scene: PlaceScene }> {
  const out: Array<{ id: string; scene: PlaceScene }> = [];
  for (const node of Array.from(PLACE_NODES)) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[];
    for (const row of rows) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const living = placeFromLesson(row.id, lesson.beats, keyed(row));
      if (living) out.push({ id: row.id, scene: living.scene });
    }
  }
  return out;
}

const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// These tests walk every place-value lesson; on a busy machine they can pass the
// default 5 s limit. The limit is only a stopwatch: nothing they check is relaxed.
vi.setConfig({ testTimeout: 60_000 });

describe('place-value board on a phone stage', () => {
  const all = scenes();

  // A 390 px phone: the developer gallery (318), the practice lesson sheet (350), and round them; the compact board is 240 px tall.
  for (const stageW of [318, 340, 350, 366]) {
    it(`the close-up and the badge cover nothing showing (stage ${stageW} px)`, () => {
      const stageH = 240;
      let placed = 0;
      for (const { id, scene } of all) {
        const avail = Math.max(240, stageW - 8);
        const L = placeLayout(scene, avail, Math.floor(stageH / 6.6));
        const left = Math.max(0, (avail - L.width) / 2) + 4;
        for (const cursor of cursorsOf(scene)) {
          const state = placeBoardAt(scene, cursor);
          if (!state.zoom && !state.badge) continue;
          const base = placeCamera(scene, state, cursor, L, stageH);
          const geo = { left, stageW, stageH };
          const extras = placeExtras(scene, state, cursor, L, base, geo, !!state.zoom && zoomOnRight(L, state.zoom.high, avail));
          expect(extras.clear, `${id} ${cursor.line}:${cursor.frame}`).toBe(true);
          const { hard } = placeObstacles(scene, state, cursor, L, extras.camera, geo);
          for (const box of [extras.zoom, extras.badge]) {
            if (!box) continue;
            placed += 1;
            expect(hard.filter((o) => hits(box, o)), `${id} ${cursor.line}:${cursor.frame}`).toEqual([]);
            // On the stage, below the column headers.
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.w).toBeLessThanOrEqual(stageW);
            expect(box.y).toBeGreaterThanOrEqual(L.headerH);
            expect(box.y + box.h).toBeLessThanOrEqual(stageH);
          }
          // The badge sits beside the close-up, or inside it when there is no room for it on its own.
          if (extras.zoom && extras.badge && !extras.merged) expect(hits(extras.zoom, extras.badge)).toBe(false);
          // The close-up's words stay readable.
          if (extras.zoom) expect(extras.zoom.font).toBeGreaterThanOrEqual(10);
        }
      }
      expect(placed).toBeGreaterThan(100);
    });
  }

  it('no row shows only a sliver at the edge of the window', () => {
    const stageH = 240;
    let hidden = 0;
    for (const { id, scene } of all) {
      const L = placeLayout(scene, 310, Math.floor(stageH / 6.6));
      for (const cursor of cursorsOf(scene)) {
        const state = placeBoardAt(scene, cursor);
        const camera = placeCamera(scene, state, cursor, L, stageH);
        const peek = peekingRows(scene, state, L, camera);
        hidden += peek.size;
        const top = -camera.cam;
        const bottom = top + camera.viewH;
        for (const r of scene.rows) {
          const y = L.rowY.get(r.id);
          if (y === undefined || peek.has(r.id) || !r.cells.some((c) => state.visible.has(c.id))) continue;
          const seen = Math.min(y + L.ch + 2, bottom) - Math.max(y - 2, top);
          // Either out of the window or at least most of it in view.
          if (seen > 0) expect(seen / (L.ch + 4), `${id} ${cursor.line}:${cursor.frame} ${r.id}`).toBeGreaterThanOrEqual(0.6);
        }
        // The row the eye is on is never hidden.
        if (state.focusRow) expect(peek.has(state.focusRow)).toBe(false);
      }
    }
    expect(hidden).toBeGreaterThan(0);
  });
});
