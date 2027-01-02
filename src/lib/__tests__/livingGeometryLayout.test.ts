import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { buildGeoScene } from '@/lib/living/geometry/build';
import { geometryFromLesson } from '@/lib/living/geometry/fromLesson';
import { itemById } from '@/lib/living/geometry/state';
import type { GeoScene, Pt } from '@/lib/living/geometry/types';
import { LABEL_PX, fitFigure, labelRect, layoutLabels, sketchNote, textWidth, type Rect } from '@/components/living/geometry/draw';
import { MAX_SCALE, ROW_EM, ROW_PAD_EM, checkHeadH, phoneLayout, stageLayout } from '@/components/living/geometry/boardLayout';

/** How the geometry board lays out its stage: labels clear of each other, figures big enough to read. */

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function allScenes(): GeoScene[] {
  const out: GeoScene[] = [];
  for (const ch of ['gr5_area', 'gr5_angles', 'gr5_triangles']) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', ch + '.json'), 'utf8')) as Array<{ id: string; options: Array<{ id: string; text: string }>; correctAnswer: string }>;
    for (const r of rows) {
      const lesson = LESSONS[r.id];
      if (!lesson) continue;
      const keyed = r.options.find((o) => o.id === r.correctAnswer)?.text ?? '';
      const living = geometryFromLesson(r.id, lesson.beats, keyed);
      if (living) out.push(living.scene);
    }
  }
  return out;
}

/** Scenes about angles (their figure is drawn by its angles, not its sides), and those of them that draw a triangle. */
const ANGLE_KINDS = new Set<GeoScene['kind']>(['angles', 'angleSum', 'angleParts', 'crossing', 'isoBase', 'triParts', 'exterior', 'halfNext', 'turnRest', 'crossingThree',
  // Round 3 angle scenes: lines, rays and protractors, no polygon to measure.
  'suppPart', 'parallel', 'spokes', 'suppComp', 'halves', 'shareArm', 'raysFan', 'sameTaken', 'pairs']);
const TRIANGLE_ANGLE_KINDS = new Set<GeoScene['kind']>(['angleSum', 'isoBase', 'triParts', 'exterior']);

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.y0 < b.y1 - 0.01 && b.y0 < a.y1 - 0.01;

function figureSize(scene: GeoScene): { w: number; h: number } {
  const fig = scene.stage.items.find((i) => i.kind === 'poly' && i.role === 'figure');
  if (!fig || fig.kind !== 'poly') return { w: 0, h: 0 };
  const px = fig.pts.map((p): Pt => [scene.stage.map.ox + p[0] * scene.stage.map.sx, scene.stage.map.oy + p[1] * scene.stage.map.sy]);
  const xs = px.map((p) => p[0]);
  const ys = px.map((p) => p[1]);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

describe('geometry stage layout', () => {
  const scenes = allScenes();

  it('finds the scenes', () => {
    expect(scenes.length).toBeGreaterThanOrEqual(150);
  });

  it('never lets two labels (or the "not to scale" note) cover each other, and keeps them on the stage', () => {
    for (const scene of scenes) {
      const layout = layoutLabels(scene, (id) => itemById(scene, id), (t) => textWidth(t, LABEL_PX));
      const rects = Array.from(layout.values()).map((p) => labelRect(p, p.w));
      const note = sketchNote(scene);
      if (note) rects.push(note.rect);
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        expect(r.x0 >= -0.5 && r.y0 >= -0.5 && r.x1 <= scene.stage.w + 0.5 && r.y1 <= scene.stage.h + 0.5, scene.id + ' label off the stage').toBe(true);
        for (let j = i + 1; j < rects.length; j++) expect(overlap(r, rects[j]), scene.id + ' labels overlap').toBe(false);
      }
    }
  });

  it('draws a shape big enough to read, using the height of the stage', () => {
    for (const scene of scenes) {
      if (ANGLE_KINDS.has(scene.kind)) continue;
      if (scene.kind === 'reach') {
        // No polygon: the longest side lies flat, the two others stand on its ends.
        const { sx } = scene.stage.map;
        const base = scene.stage.items.find((i) => i.id === 'base');
        const arms = scene.stage.items.filter((i) => i.kind === 'arm');
        expect(base?.kind === 'seg' ? Math.abs(base.to[0] - base.from[0]) * sx : 0, scene.id).toBeGreaterThanOrEqual(100);
        for (const a of arms) expect(a.kind === 'arm' ? a.len * sx : 0, scene.id).toBeGreaterThanOrEqual(34);
        continue;
      }
      const { w, h } = figureSize(scene);
      expect(Math.min(w, h), scene.id).toBeGreaterThanOrEqual(34);
      expect(Math.max(w, h), scene.id).toBeGreaterThanOrEqual(100);
    }
    // Base 7, height 12: as tall as the stage allows, to scale.
    const tall = buildGeoScene({ id: 't', figure: { kind: 'triangle', shape: 'scalene', sides: { bc: '7 cm' }, height: '12 cm' }, asks: 'area' })!;
    expect(figureSize(tall).h).toBeCloseTo(104, 6);
    expect(tall.scale).toBe('exact');
    // Base 4, height 11 would be a sliver: a sketch, widened, and it says so.
    const thin = buildGeoScene({ id: 's', figure: { kind: 'triangle', shape: 'scalene', sides: { bc: '4 cm' }, height: '11 cm' }, asks: 'area' })!;
    expect(thin.scale).toBe('sketch');
    expect(figureSize(thin).w).toBeGreaterThanOrEqual(60);
    expect(sketchNote(thin)).not.toBeNull();
  });

  it('keeps the "Area = ?" tag off the triangle\'s edges and its height', () => {
    const tri = buildGeoScene({ id: 't', figure: { kind: 'triangle', shape: 'scalene', sides: { bc: '7 cm' }, height: '12 cm' }, asks: 'area' })!;
    const layout = layoutLabels(tri, (id) => itemById(tri, id), (t) => textWidth(t, LABEL_PX));
    const res = layout.get('res')!;
    const r = labelRect(res, res.w);
    const hgt = itemById(tri, 'hgt');
    if (hgt?.kind !== 'seg') throw new Error('no height');
    const x = tri.stage.map.ox + hgt.from[0] * tri.stage.map.sx;
    expect(r.x1 < x || r.x0 > x).toBe(true);
  });

  it('writes each angle of a triangle at its own corner', () => {
    for (const scene of scenes) {
      if (!TRIANGLE_ANGLE_KINDS.has(scene.kind)) continue;
      const tri = itemById(scene, 'tri');
      if (tri?.kind !== 'poly') continue;
      const px = tri.pts.map((p): Pt => [scene.stage.map.ox + p[0] * scene.stage.map.sx, scene.stage.map.oy + p[1] * scene.stage.map.sy]);
      const layout = layoutLabels(scene, (id) => itemById(scene, id), (t) => textWidth(t, LABEL_PX));
      ['a', 'b', 'c'].forEach((id, i) => {
        const r = labelRect(layout.get(id)!, layout.get(id)!.w);
        const c: Pt = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
        // Nearer its own corner than the other two.
        const d = px.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]));
        expect(d[i], scene.id + ' ' + id).toBeLessThanOrEqual(Math.min(...d) + 1e-9);
      });
    }
  });

  it('draws the angles of a triangle within a twentieth of a degree of their labels', () => {
    for (const scene of scenes) {
      if (!TRIANGLE_ANGLE_KINDS.has(scene.kind)) continue;
      const tri = itemById(scene, 'tri');
      if (tri?.kind !== 'poly') continue;
      ['a', 'b', 'c'].forEach((id, i) => {
        const m = scene.stage.measures.find((v) => v.id === id)!;
        const p = tri.pts[i];
        const u = tri.pts[(i + 1) % 3];
        const v = tri.pts[(i + 2) % 3];
        const d1 = [u[0] - p[0], u[1] - p[1]];
        const d2 = [v[0] - p[0], v[1] - p[1]];
        const drawn = (Math.acos((d1[0] * d2[0] + d1[1] * d2[1]) / (Math.hypot(d1[0], d1[1]) * Math.hypot(d2[0], d2[1]))) * 180) / Math.PI;
        expect(Math.abs(drawn - m.value.n / m.value.d), scene.id + ' ' + id).toBeLessThan(0.05);
      });
    }
  });
});

describe('geometry board: the working has room for what it writes', () => {
  const scenes = allScenes();
  const checked = scenes.filter((s) => s.lines.some((ln) => ln.work?.kind === 'check'));

  it('a row is ROW_EM of its type: its line height and its padding', () => {
    // The board sets line-height ROW_EM - ROW_PAD_EM on the working and py-[0.12em] on each row.
    expect(ROW_PAD_EM).toBeCloseTo(2 * 0.12, 9);
    expect(ROW_EM - ROW_PAD_EM).toBeGreaterThanOrEqual(1.2);
  });

  it('with a check, the working has room for whole rows and the check heading, on a phone and on the stage', () => {
    expect(checked.length).toBeGreaterThan(0);
    expect(checked.some((s) => s.id.endsWith('G5C_TRIANGLES_013'))).toBe(true);
    for (const scene of checked) {
      const rows = scene.lines.filter((ln) => ln.work).length;
      if (rows < 2) continue;
      // Phone boxes (the column player and a taller phone stage) and the wide stage.
      for (const [w, h] of [[342, 288], [342, 340], [342, 384], [358, 420], [358, 520]]) {
        const L = phoneLayout(w, h, rows, true);
        // Whole rows, and the heading's room on top of them.
        const n = (L.workH - 12 - checkHeadH(L.font)) / (ROW_EM * L.font);
        expect(Math.abs(n - Math.round(n)), `${scene.id} at ${w}x${h}`).toBeLessThan(0.05);
        expect(Math.round(n), `${scene.id} at ${w}x${h}`).toBeGreaterThanOrEqual(1);
        expect(L.figH, `${scene.id} at ${w}x${h}`).toBeGreaterThanOrEqual(90);
      }
      for (const [w, h] of [[700, 480], [1100, 640]]) {
        const S = stageLayout(w, h, scene.stage.w, scene.stage.h, rows, true);
        if (S.side) continue;
        expect(S.workH - 16, `${scene.id} stage ${w}x${h}`).toBeGreaterThanOrEqual(ROW_EM * S.font + checkHeadH(S.font) - 0.5);
      }
    }
  });

  it('G5C_TRIANGLES_013 on a phone: the last move shows the check and the ringed answer in full, and the shape still fits its labels', () => {
    const scene = checked.find((s) => s.id.endsWith('G5C_TRIANGLES_013'))!;
    const rows = scene.lines.filter((ln) => ln.work).length;
    for (const [w, h] of [[342, 340], [342, 384]]) {
      const L = phoneLayout(w, h, rows, true);
      expect(L.workH - 12, `${w}x${h}`).toBeGreaterThanOrEqual(2 * ROW_EM * L.font + checkHeadH(L.font) - 0.5);
      const v = fitFigure(scene, (id) => itemById(scene, id), L.figW - 8, L.figH - 6, (t) => textWidth(t, LABEL_PX), 21, MAX_SCALE);
      expect(v.fits, `${w}x${h}`).toBe(true);
    }
  });
});
