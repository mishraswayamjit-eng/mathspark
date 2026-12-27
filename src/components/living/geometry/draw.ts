/**
 * Drawing helpers for the geometry board's stage: where things go in pixels, sector paths,
 * label positions. Pure functions (no React), so the board stays readable.
 */

import { toPx } from '@/lib/living/geometry/state';
import type { GeoScene, Measure, Pt, StageItem, Tone } from '@/lib/living/geometry/types';

export const TONE_FILL: Record<Tone, string> = {
  a: 'color-mix(in srgb, var(--color-action) 18%, var(--color-card))',
  b: 'color-mix(in srgb, var(--color-strong) 22%, var(--color-card))',
  c: 'color-mix(in srgb, var(--color-star) 30%, var(--color-card))',
  u: 'var(--color-hint)',
};
export const TONE_INK: Record<Tone, string> = {
  a: 'var(--color-action)',
  b: 'var(--color-strong)',
  c: 'var(--color-hint-ink)',
  u: 'var(--color-hint-ink)',
};

export type Poly = Extract<StageItem, { kind: 'poly' }>;
export type Wedge = Extract<StageItem, { kind: 'wedge' }>;
export type Meter = Extract<StageItem, { kind: 'meter' }>;

export const deg = (v: { n: number; d: number }) => v.n / v.d;

/** A point at `angle` degrees (anticlockwise from pointing right) and radius r from c, on a stage where y runs down. */
export function polar(c: Pt, r: number, angle: number): Pt {
  const a = (angle * Math.PI) / 180;
  return [c[0] + r * Math.cos(a), c[1] - r * Math.sin(a)];
}

/** A filled sector from `start` for `sweep` degrees. */
export function sectorPath(c: Pt, r: number, start: number, sweep: number): string {
  if (sweep >= 359.999) {
    const p = polar(c, r, start);
    const q = polar(c, r, start + 180);
    return `M ${p[0]} ${p[1]} A ${r} ${r} 0 1 0 ${q[0]} ${q[1]} A ${r} ${r} 0 1 0 ${p[0]} ${p[1]} Z`;
  }
  const p = polar(c, r, start);
  const q = polar(c, r, start + sweep);
  return `M ${c[0]} ${c[1]} L ${p[0]} ${p[1]} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 0 ${q[0]} ${q[1]} Z`;
}

/** Just the arc. */
export function arcPath(c: Pt, r: number, start: number, sweep: number): string {
  const p = polar(c, r, start);
  if (sweep >= 359.999) {
    const q = polar(c, r, start + 180);
    return `M ${p[0]} ${p[1]} A ${r} ${r} 0 1 0 ${q[0]} ${q[1]} A ${r} ${r} 0 1 0 ${p[0]} ${p[1]}`;
  }
  const q = polar(c, r, start + sweep);
  return `M ${p[0]} ${p[1]} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 0 ${q[0]} ${q[1]}`;
}

/** Tick marks round a protractor: every 10°, longer every 30°. */
export function ticksPath(c: Pt, r: number, start: number, total: number): string {
  let d = '';
  for (let a = 0; a <= total + 1e-9; a += 10) {
    const long = a % 30 === 0;
    const p = polar(c, r, start + a);
    const q = polar(c, r - (long ? 9 : 5), start + a);
    d += `M ${p[0]} ${p[1]} L ${q[0]} ${q[1]} `;
  }
  return d;
}

export function pxPts(scene: GeoScene, pts: Pt[]): Pt[] {
  return pts.map((p) => toPx(scene, p));
}

export function pointsAttr(pts: Pt[]): string {
  return pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
}

export function centroid(pts: Pt[]): Pt {
  const x = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const y = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return [x, y];
}

export interface LabelPlace {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}

/** Where a measure's label goes, in pixels. */
export function labelPlace(scene: GeoScene, m: Measure, itemOf: (id: string) => StageItem | undefined): LabelPlace | null {
  const it = itemOf(m.on.item);
  if (!it) return null;
  const clamp = (p: LabelPlace): LabelPlace => ({ ...p, x: Math.max(8, Math.min(scene.stage.w - 8, p.x)), y: Math.max(12, Math.min(scene.stage.h - 4, p.y)) });
  if (it.kind === 'poly') {
    const pts = pxPts(scene, it.pts);
    const c = centroid(pts);
    if ('edge' in m.on) {
      const a = pts[m.on.edge];
      const b = pts[(m.on.edge + 1) % pts.length];
      const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let nx = -(b[1] - a[1]);
      let ny = b[0] - a[0];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      if (nx * (mid[0] - c[0]) + ny * (mid[1] - c[1]) < 0) { nx = -nx; ny = -ny; }
      const anchor = nx > 0.6 ? 'start' : nx < -0.6 ? 'end' : 'middle';
      const off = Math.abs(ny) > 0.6 ? 9 : 7;
      return clamp({ x: mid[0] + nx * off, y: mid[1] + ny * off + (ny > 0.6 ? 10 : ny < -0.6 ? -1 : 4), anchor });
    }
    if ('corner' in m.on) {
      const p = pts[m.on.corner];
      const prev = pts[(m.on.corner + pts.length - 1) % pts.length];
      const next = pts[(m.on.corner + 1) % pts.length];
      const u1 = unit([prev[0] - p[0], prev[1] - p[1]]);
      const u2 = unit([next[0] - p[0], next[1] - p[1]]);
      const bis = unit([u1[0] + u2[0], u1[1] + u2[1]]);
      const sin = Math.abs(u1[0] * u2[1] - u1[1] * u2[0]);
      const d = Math.min(46, 22 / Math.max(0.35, sin));
      return clamp({ x: p[0] + bis[0] * d, y: p[1] + bis[1] * d + 4, anchor: 'middle' });
    }
    if ('inside' in m.on) {
      // A triangle's middle is low down; a rectangle's is its centre.
      return clamp({ x: c[0], y: c[1] + (pts.length === 3 ? 8 : 4), anchor: 'middle' });
    }
  }
  if (it.kind === 'seg' && 'seg' in m.on) {
    const a = toPx(scene, it.from);
    const b = toPx(scene, it.to);
    return clamp({ x: (a[0] + b[0]) / 2 + 6, y: (a[1] + b[1]) / 2 + 4, anchor: 'start' });
  }
  if (it.kind === 'wedge') {
    const c = toPx(scene, it.at);
    const sweep = deg(it.sweep);
    const mid = deg(it.start) + sweep / 2;
    const meter = scene.stage.items.find((i): i is Meter => i.kind === 'meter' && i.at[0] === it.at[0] && i.at[1] === it.at[1]);
    const r = sweep >= 34 ? it.r + 20 : (meter ? meter.r : it.r * 2.6) + 14;
    const p = polar(c, r, mid);
    const cos = Math.cos((mid * Math.PI) / 180);
    return clamp({ x: p[0], y: p[1] + 4, anchor: sweep >= 34 ? 'middle' : cos > 0.4 ? 'start' : cos < -0.4 ? 'end' : 'middle' });
  }
  if (it.kind === 'meter') {
    const c = toPx(scene, it.at);
    const total = deg(it.total);
    const mid = deg(it.start) + total / 2;
    const p = polar(c, it.r + 9, mid);
    return clamp({ x: p[0], y: p[1] + (total === 180 ? -1 : 2), anchor: total === 90 ? 'start' : 'middle' });
  }
  return null;
}

function unit(v: Pt): Pt {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
}

/** The arm length for a wedge's sides: just inside the protractor at the same point. */
export function armLength(scene: GeoScene, w: Wedge): number {
  const meter = scene.stage.items.find((i): i is Meter => i.kind === 'meter' && i.at[0] === w.at[0] && i.at[1] === w.at[1]);
  return meter ? meter.r - 2 : w.r * 2.4;
}

/** Roughly how wide a label is, for the pill behind a mystery. */
export function textWidth(text: string, px: number): number {
  return text.length * px * 0.56 + 4;
}
