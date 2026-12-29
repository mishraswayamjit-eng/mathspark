/**
 * Drawing helpers for the geometry board's stage: where things go in pixels, sector paths,
 * label positions. Pure functions (no React), so the board stays readable.
 */

import { valueText } from '@/lib/living/geometry/numbers';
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
export type Arm = Extract<StageItem, { kind: 'arm' }>;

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
  if (it.kind === 'arm' && 'seg' in m.on) return clamp(armLabelAt(scene, it, it.from));
  if (it.kind === 'wedge') {
    const c = toPx(scene, it.at);
    const sweep = deg(it.sweep);
    const mid = deg(it.start) + sweep / 2;
    const meter = scene.stage.items.find((i): i is Meter => i.kind === 'meter' && i.at[0] === it.at[0] && i.at[1] === it.at[1]);
    // A torn corner's extra slice sits flush with the corner's far side, which is a side of the
    // triangle: its label goes just past that side, outside the shape, so it is not read as an angle.
    if (scene.claims.some((cl) => cl.kind === 'tornParts' && cl.extras.some((e) => e.slice === it.id))) {
      const q = polar(c, it.r + 12, deg(it.start) + sweep + 24);
      return clamp({ x: q[0], y: q[1] + 4, anchor: 'middle' });
    }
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

/** Where a hinged side's free end is, in pixels, when it points `angle` degrees. */
export function armTip(scene: GeoScene, it: Arm, angle: number): Pt {
  return polar(toPx(scene, it.at), it.len * scene.stage.map.sx, angle);
}

/**
 * A hinged side's label, beside its middle on the outside, when it points `angle` degrees. The
 * anchor is the one it has where it starts (`from`), so the label can slide when the side swings.
 */
function armLabelAt(scene: GeoScene, it: Arm, angle: number): LabelPlace {
  const h = toPx(scene, it.at);
  const t = armTip(scene, it, angle);
  const mid: Pt = [(h[0] + t[0]) / 2, (h[1] + t[1]) / 2];
  const d = unit([t[0] - h[0], t[1] - h[1]]);
  let n: Pt = [d[1], -d[0]];
  const centre = scene.stage.w / 2;
  // Lying flat: the label goes above. Standing: on the side away from the middle of the stage.
  if (Math.abs(d[0]) > 0.9) { if (n[1] > 0) n = [-n[0], -n[1]]; } else if (n[0] * (h[0] - centre) < 0) n = [-n[0], -n[1]];
  const startN = (() => {
    const t0 = armTip(scene, it, it.from);
    const d0 = unit([t0[0] - h[0], t0[1] - h[1]]);
    let m: Pt = [d0[1], -d0[0]];
    if (Math.abs(d0[0]) > 0.9) { if (m[1] > 0) m = [-m[0], -m[1]]; } else if (m[0] * (h[0] - centre) < 0) m = [-m[0], -m[1]];
    return m;
  })();
  const anchor = startN[0] > 0.5 ? 'start' : startN[0] < -0.5 ? 'end' : 'middle';
  return { x: mid[0] + n[0] * 9, y: mid[1] + n[1] * 9 + 4, anchor };
}

/** How far a hinged side's label slides when the side swings from where it starts to where it ends. */
export function armLabelShift(scene: GeoScene, it: Arm): Pt {
  const a = armLabelAt(scene, it, it.from);
  const b = armLabelAt(scene, it, it.to);
  return [b.x - a.x, b.y - a.y];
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

/** Roughly how wide a label is, for the pill behind a mystery (until the real width is measured). */
export function textWidth(text: string, px: number): number {
  return text.length * px * 0.56 + 9;
}

// ── Labels that never cover each other ─────────────────────────────────────────

export const LABEL_PX = 13;

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface PlacedLabel extends LabelPlace { w: number }

/** Everything a measure's label can say: its mystery text and its value. */
export function labelTexts(scene: GeoScene, m: Measure): string[] {
  const out = [(m.prefix ?? '') + (valueText(m.value, m.family, m.unit, scene.fractions) ?? '')];
  if (m.unknown) out.push(m.ask ?? '?');
  return out;
}

/** The box a label (and its pill) covers. */
export function labelRect(p: LabelPlace, w: number): Rect {
  const x0 = p.anchor === 'start' ? p.x - 4.5 : p.anchor === 'end' ? p.x - w + 4.5 : p.x - w / 2;
  return { x0, y0: p.y - LABEL_PX + 1, x1: x0 + w, y1: p.y + 6 };
}

/** The straight lines drawn on the stage: the figure's and box's edges, segments, the arms of angles. */
function stageLines(scene: GeoScene): Array<[Pt, Pt]> {
  const out: Array<[Pt, Pt]> = [];
  for (const it of scene.stage.items) {
    if (it.kind === 'poly' && it.role !== 'piece') {
      const pts = pxPts(scene, it.pts);
      pts.forEach((p, i) => out.push([p, pts[(i + 1) % pts.length]]));
    } else if (it.kind === 'seg') out.push([toPx(scene, it.from), toPx(scene, it.to)]);
    else if (it.kind === 'arm') out.push([toPx(scene, it.at), armTip(scene, it, it.from)]);
    else if (it.kind === 'wedge' && it.arms) {
      const c = toPx(scene, it.at);
      const len = armLength(scene, it);
      out.push([c, polar(c, len, deg(it.start))], [c, polar(c, len, deg(it.start) + deg(it.sweep))]);
    }
  }
  return out;
}

/** Is p inside a convex polygon (either winding)? */
function insideConvex(p: Pt, poly: Pt[]): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const s = Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    if (s === 0) continue;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

function overlap(a: Rect, b: Rect): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** Does the segment a–b pass through (or within 2 px of, as lines have width) the rectangle? */
function segHitsRect(a: Pt, b: Pt, r: Rect): boolean {
  const x0 = r.x0 - 2;
  const y0 = r.y0 - 2;
  const x1 = r.x1 + 2;
  const y1 = r.y1 + 2;
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const clip = (p: number, q0: number): boolean => {
    if (Math.abs(p) < 1e-12) return q0 >= 0;
    const t = q0 / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  return clip(-dx, a[0] - x0) && clip(dx, x1 - a[0]) && clip(-dy, a[1] - y0) && clip(dy, y1 - a[1]) && t0 <= t1;
}

/**
 * Where every label goes, decided once for the whole scene (so a label never jumps when another
 * appears) and from measured widths: each label keeps its own place unless that covers another
 * label or a line, when it moves the smallest step that is clear. A mystery in the middle of a
 * shape ("Area = ?") stays inside when it fits between the edges and the height, else it sits
 * just beside the shape.
 */
/** A sketch says so, small, in the stage's bottom right corner (labels keep clear of it). */
export function sketchNote(scene: GeoScene): { x: number; y: number; text: string; rect: Rect } | null {
  if (scene.scale !== 'sketch') return null;
  const x = scene.stage.w - 4;
  const y = scene.stage.h - 4;
  return { x, y, text: 'Not to scale', rect: { x0: x - 70, y0: y - 10, x1: x, y1: y + 3 } };
}

export function layoutLabels(
  scene: GeoScene, itemOf: (id: string) => StageItem | undefined, widthOf: (text: string) => number,
): Map<string, PlacedLabel> {
  const out = new Map<string, PlacedLabel>();
  const note = sketchNote(scene);
  const placed: Rect[] = note ? [note.rect] : [];
  const lines = stageLines(scene);
  const { w: W, h: H } = scene.stage;
  const crossings = (r: Rect) => lines.reduce((n, [a, b]) => n + (segHitsRect(a, b, r) ? 1 : 0), 0);
  const offStage = (r: Rect) => Math.max(0, -r.x0) + Math.max(0, r.x1 - W) + Math.max(0, -r.y0) + Math.max(0, r.y1 - H);
  const cost = (r: Rect) => 1000 * placed.filter((p) => overlap(p, r)).length + 300 * Math.min(1, offStage(r)) + 200 * crossings(r);
  const order = [...scene.stage.measures.filter((m) => !('inside' in m.on)), ...scene.stage.measures.filter((m) => 'inside' in m.on)];
  for (const m of order) {
    const base = labelPlace(scene, m, itemOf);
    if (!base) continue;
    const w = Math.max(...labelTexts(scene, m).map(widthOf));
    const cands: Array<{ p: LabelPlace; extra: number }> = [];
    const it = itemOf(m.on.item);
    if ('inside' in m.on && it?.kind === 'poly') {
      // Inside: anywhere the pill fits, nearest the middle first.
      const pts = pxPts(scene, it.pts);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const [bx0, bx1, by0, by1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      for (let y = by0 + 10; y <= by1 - 4; y += 3) {
        for (let x = bx0; x <= bx1; x += 3) cands.push({ p: { x, y, anchor: 'middle' }, extra: 0.6 * Math.hypot(x - base.x, y - base.y) });
      }
      // Beside: right, then left, then under or over the shape.
      const my = (by0 + by1) / 2 + 4;
      for (const dy of [0, 10, -10, 20, -20, 30, -30]) {
        cands.push({ p: { x: bx1 + 9, y: my + dy, anchor: 'start' }, extra: 150 + Math.abs(dy) });
        cands.push({ p: { x: bx0 - 9, y: my + dy, anchor: 'end' }, extra: 160 + Math.abs(dy) });
      }
      cands.push({ p: { x: (bx0 + bx1) / 2, y: by1 + 18, anchor: 'middle' }, extra: 190 });
      cands.push({ p: { x: (bx0 + bx1) / 2, y: by0 - 8, anchor: 'middle' }, extra: 200 });
    } else {
      // A corner's label stays nearest its own corner (else it reads as another angle), inside the
      // triangle when it fits, else just outside that corner.
      const tri = 'corner' in m.on && it?.kind === 'poly' ? pxPts(scene, it.pts) : null;
      const own = 'corner' in m.on ? m.on.corner : -1;
      const away = (p: LabelPlace) => {
        if (!tri) return 0;
        const r = labelRect(p, w);
        const c: Pt = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
        const d = tri.map((v) => Math.hypot(v[0] - c[0], v[1] - c[1]));
        if (d.some((v, i) => i !== own && v < d[own] + 6)) return 400;
        return insideConvex(c, tri) ? 0 : 60;
      };
      cands.push({ p: base, extra: away(base) });
      for (let ring = 3; ring <= 48; ring += 3) {
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI) / 8;
          const p = { ...base, x: base.x + ring * Math.cos(a), y: base.y + ring * Math.sin(a) };
          cands.push({ p, extra: ring + away(p) });
        }
      }
    }
    let best = cands[0];
    let bestCost = Infinity;
    for (const c of cands) {
      const total = cost(labelRect(c.p, w)) + c.extra;
      if (total < bestCost) { best = c; bestCost = total; }
    }
    out.set(m.id, { ...best.p, w });
    placed.push(labelRect(best.p, w));
  }
  return out;
}
