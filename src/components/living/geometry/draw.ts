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

/**
 * Where a measure's label goes, in the drawing's units. `s` is the label size against LABEL_PX
 * (labels drawn bigger sit further out), `area` the part of the drawing on screen.
 */
export function labelPlace(scene: GeoScene, m: Measure, itemOf: (id: string) => StageItem | undefined, s = 1, area?: Rect): LabelPlace | null {
  const it = itemOf(m.on.item);
  if (!it) return null;
  const A = area ?? { x0: 0, y0: 0, x1: scene.stage.w, y1: scene.stage.h };
  const clamp = (p: LabelPlace): LabelPlace => ({ ...p, x: Math.max(A.x0 + 8 * s, Math.min(A.x1 - 8 * s, p.x)), y: Math.max(A.y0 + 12 * s, Math.min(A.y1 - 4 * s, p.y)) });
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
      const off = (Math.abs(ny) > 0.6 ? 9 : 7) * s;
      return clamp({ x: mid[0] + nx * off, y: mid[1] + ny * off + (ny > 0.6 ? 10 : ny < -0.6 ? -1 : 4) * s, anchor });
    }
    if ('corner' in m.on) {
      const p = pts[m.on.corner];
      const prev = pts[(m.on.corner + pts.length - 1) % pts.length];
      const next = pts[(m.on.corner + 1) % pts.length];
      const u1 = unit([prev[0] - p[0], prev[1] - p[1]]);
      const u2 = unit([next[0] - p[0], next[1] - p[1]]);
      const bis = unit([u1[0] + u2[0], u1[1] + u2[1]]);
      const sin = Math.abs(u1[0] * u2[1] - u1[1] * u2[0]);
      const d = Math.min(46, 22 / Math.max(0.35, sin)) * s;
      return clamp({ x: p[0] + bis[0] * d, y: p[1] + bis[1] * d + 4 * s, anchor: 'middle' });
    }
    if ('inside' in m.on) {
      // A triangle's middle is low down; a rectangle's is its centre.
      return clamp({ x: c[0], y: c[1] + (pts.length === 3 ? 8 : 4) * s, anchor: 'middle' });
    }
  }
  if (it.kind === 'disc' && 'inside' in m.on) {
    // The circle's area: low in the circle, clear of the radius drawn up from the centre.
    const c = toPx(scene, it.at);
    return clamp({ x: c[0], y: c[1] + it.r * scene.stage.map.sy * 0.55 + 4 * s, anchor: 'middle' });
  }
  if (it.kind === 'seg' && 'seg' in m.on) {
    const a = toPx(scene, it.from);
    const b = toPx(scene, it.to);
    // The circle stage: a line lying flat carries its label under it (the rim on the ground) or over
    // it, three quarters along (a diameter, clear of the radius drawn up from the centre).
    if (scene.stage.items.some((i) => i.kind === 'disc') && Math.abs(a[1] - b[1]) < 1e-6) {
      const ground = it.parts === 22;
      const t = ground ? 0.5 : 0.75;
      return clamp({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (ground ? 17 : -7) * s, anchor: 'middle' });
    }
    return clamp({ x: (a[0] + b[0]) / 2 + 6 * s, y: (a[1] + b[1]) / 2 + 4 * s, anchor: 'start' });
  }
  if (it.kind === 'arm' && 'seg' in m.on) return clamp(armLabelAt(scene, it, it.from, s));
  if (it.kind === 'wedge') {
    const c = toPx(scene, it.at);
    const sweep = deg(it.sweep);
    const mid = deg(it.start) + sweep / 2;
    const meter = scene.stage.items.find((i): i is Meter => i.kind === 'meter' && i.at[0] === it.at[0] && i.at[1] === it.at[1]);
    // A torn corner's extra slice sits flush with the corner's far side, which is a side of the
    // triangle: its label goes just past that side, outside the shape, so it is not read as an angle.
    if (scene.claims.some((cl) => cl.kind === 'tornParts' && cl.extras.some((e) => e.slice === it.id))) {
      const q = polar(c, it.r + 12 * s, deg(it.start) + sweep + 24);
      return clamp({ x: q[0], y: q[1] + 4 * s, anchor: 'middle' });
    }
    const r = sweep >= 34 ? it.r + 20 * s : (meter ? meter.r : it.r * 2.6) + 14 * s;
    const p = polar(c, r, mid);
    const cos = Math.cos((mid * Math.PI) / 180);
    return clamp({ x: p[0], y: p[1] + 4 * s, anchor: sweep >= 34 ? 'middle' : cos > 0.4 ? 'start' : cos < -0.4 ? 'end' : 'middle' });
  }
  if (it.kind === 'meter') {
    const c = toPx(scene, it.at);
    const total = deg(it.total);
    const mid = deg(it.start) + total / 2;
    const p = polar(c, it.r + 9 * s, mid);
    return clamp({ x: p[0], y: p[1] + (total === 180 ? -1 : 2) * s, anchor: total === 90 ? 'start' : 'middle' });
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
function armLabelAt(scene: GeoScene, it: Arm, angle: number, s = 1): LabelPlace {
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
  return { x: mid[0] + n[0] * 9 * s, y: mid[1] + n[1] * 9 * s + 4 * s, anchor };
}

/** How far a hinged side's label slides when the side swings from where it starts to where it ends. */
export function armLabelShift(scene: GeoScene, it: Arm, s = 1): Pt {
  const a = armLabelAt(scene, it, it.from, s);
  const b = armLabelAt(scene, it, it.to, s);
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

/** The box a label (and its pill) covers, for a label `px` high (in the drawing's units). */
export function labelRect(p: LabelPlace, w: number, px = LABEL_PX): Rect {
  const s = px / LABEL_PX;
  const x0 = p.anchor === 'start' ? p.x - 4.5 * s : p.anchor === 'end' ? p.x - w + 4.5 * s : p.x - w / 2;
  return { x0, y0: p.y - (LABEL_PX - 1) * s, x1: x0 + w, y1: p.y + 6 * s };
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
    // A circle's rim, so no label sits on it (in short straight pieces).
    if (it.kind === 'disc') {
      const c = toPx(scene, it.at);
      const rr = it.r * scene.stage.map.sx;
      for (let i = 0; i < 24; i++) out.push([polar(c, rr, i * 15), polar(c, rr, (i + 1) * 15)]);
    }
    // A protractor's rim, so no label sits on it (in short straight pieces).
    if (it.kind === 'meter') {
      const c = toPx(scene, it.at);
      const total = deg(it.total);
      const n = Math.max(2, Math.ceil(total / 15));
      for (let i = 0; i < n; i++) out.push([polar(c, it.r, deg(it.start) + (total * i) / n), polar(c, it.r, deg(it.start) + (total * (i + 1)) / n)]);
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
export function sketchNote(scene: GeoScene, px = 11, area?: Rect): { x: number; y: number; px: number; text: string; rect: Rect } | null {
  if (scene.scale !== 'sketch') return null;
  const s = px / 11;
  const x = (area ? area.x1 : scene.stage.w) - 4 * s;
  const y = (area ? area.y1 : scene.stage.h) - 4 * s;
  return { x, y, px, text: 'Not to scale', rect: { x0: x - 70 * s, y0: y - 10 * s, x1: x, y1: y + 3 * s } };
}

export function layoutLabels(
  scene: GeoScene, itemOf: (id: string) => StageItem | undefined, widthOf: (text: string) => number,
  px = LABEL_PX, area?: Rect, notePx = 11,
): Map<string, PlacedLabel> {
  const out = new Map<string, PlacedLabel>();
  const s = px / LABEL_PX;
  const note = sketchNote(scene, notePx, area);
  const placed: Rect[] = note ? [note.rect] : [];
  const lines = stageLines(scene);
  const A = area ?? { x0: 0, y0: 0, x1: scene.stage.w, y1: scene.stage.h };
  const rectOf = (p: LabelPlace, w: number) => labelRect(p, w, px);
  const crossings = (r: Rect) => lines.reduce((n, [a, b]) => n + (segHitsRect(a, b, r) ? 1 : 0), 0);
  const offStage = (r: Rect) => Math.max(0, A.x0 - r.x0) + Math.max(0, r.x1 - A.x1) + Math.max(0, A.y0 - r.y0) + Math.max(0, r.y1 - A.y1);
  // Labels drawn bigger than LABEL_PX may use room round the figure (the board fits the figure to them),
  // so a line through one costs more than going outside the room for now.
  const crossCost = s > 1 ? 450 : 200;
  const cost = (r: Rect) => 1000 * placed.filter((p) => overlap(p, r)).length + 300 * Math.min(1, offStage(r)) + crossCost * crossings(r);
  const order = [...scene.stage.measures.filter((m) => !('inside' in m.on)), ...scene.stage.measures.filter((m) => 'inside' in m.on)];
  for (const m of order) {
    const base = labelPlace(scene, m, itemOf, s, A);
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
      for (let y = by0 + 10 * s; y <= by1 - 4 * s; y += 3 * s) {
        for (let x = bx0; x <= bx1; x += 3 * s) cands.push({ p: { x, y, anchor: 'middle' }, extra: (0.6 * Math.hypot(x - base.x, y - base.y)) / s });
      }
      // Beside: right, then left, then under or over the shape. A tag wider than the shape reads
      // better under or over it (and leaves the room at the sides to the figure).
      const wider = w > bx1 - bx0;
      const my = (by0 + by1) / 2 + 4 * s;
      for (const dy of [0, 10, -10, 20, -20, 30, -30]) {
        cands.push({ p: { x: bx1 + 9 * s, y: my + dy * s, anchor: 'start' }, extra: (wider ? 210 : 150) + Math.abs(dy) });
        cands.push({ p: { x: bx0 - 9 * s, y: my + dy * s, anchor: 'end' }, extra: (wider ? 220 : 160) + Math.abs(dy) });
      }
      cands.push({ p: { x: (bx0 + bx1) / 2, y: by1 + 18 * s, anchor: 'middle' }, extra: wider ? 140 : 190 });
      cands.push({ p: { x: (bx0 + bx1) / 2, y: by0 - 8 * s, anchor: 'middle' }, extra: wider ? 145 : 200 });
      // Under the label of the bottom side, or over the label of the top one.
      for (const row of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]) {
        cands.push({ p: { x: (bx0 + bx1) / 2, y: by1 + 18 * s + row * 1.45 * px, anchor: 'middle' }, extra: (wider ? 150 : 210) + 10 * row });
        cands.push({ p: { x: (bx0 + bx1) / 2, y: by0 - 8 * s - row * 1.45 * px, anchor: 'middle' }, extra: (wider ? 155 : 215) + 10 * row });
      }
    } else {
      // A corner's label stays nearest its own corner (else it reads as another angle), inside the
      // triangle when it fits, else just outside that corner.
      const tri = 'corner' in m.on && it?.kind === 'poly' ? pxPts(scene, it.pts) : null;
      const own = 'corner' in m.on ? m.on.corner : -1;
      const away = (p: LabelPlace) => {
        if (!tri) return 0;
        const r = rectOf(p, w);
        const c: Pt = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
        const d = tri.map((v) => Math.hypot(v[0] - c[0], v[1] - c[1]));
        if (d.some((v, i) => i !== own && v < d[own] + 6 * s)) return 400;
        return insideConvex(c, tri) ? 0 : 60;
      };
      cands.push({ p: base, extra: away(base) });
      // Bigger labels may move further (rings counted in label heights, so the costs stay alike).
      const far = s > 1 ? 72 : 48;
      for (let ring = 3; ring <= far; ring += 3) {
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI) / 8;
          const p = { ...base, x: base.x + ring * s * Math.cos(a), y: base.y + ring * s * Math.sin(a) };
          cands.push({ p, extra: ring + away(p) });
        }
      }
    }
    // A hinged side's label slides with the side when it swings: where it lands must be clear too.
    const shift = it?.kind === 'arm' && it.to !== it.from ? armLabelShift(scene, it, s) : null;
    const moved = (r: Rect): Rect | null => (shift ? { x0: r.x0 + shift[0], y0: r.y0 + shift[1], x1: r.x1 + shift[0], y1: r.y1 + shift[1] } : null);
    let best = cands[0];
    let bestCost = Infinity;
    for (const c of cands) {
      const r = rectOf(c.p, w);
      const r2 = moved(r);
      const total = cost(r) + (r2 ? 1000 * placed.filter((p) => overlap(p, r2)).length : 0) + c.extra;
      if (total < bestCost) { best = c; bestCost = total; }
    }
    out.set(m.id, { ...best.p, w });
    placed.push(rectOf(best.p, w));
    const landed = moved(rectOf(best.p, w));
    if (landed) placed.push(landed);
  }
  return out;
}

// ── The part of the drawing on screen, and how big its labels are drawn ──────────

/** The box round everything drawn on the stage (not the labels), in the drawing's units. */
export function contentBox(scene: GeoScene): Rect {
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (p: Pt) => { xs.push(p[0]); ys.push(p[1]); };
  const arc = (c: Pt, r: number, start: number, sweep: number) => {
    add(c);
    const n = Math.max(2, Math.ceil(Math.abs(sweep) / 10));
    for (let i = 0; i <= n; i++) add(polar(c, r, start + (sweep * i) / n));
  };
  const byId = (id: string) => scene.stage.items.find((i) => i.id === id);
  for (const it of scene.stage.items) {
    if (it.kind === 'poly') {
      const pts = pxPts(scene, it.pts);
      pts.forEach(add);
      // A piece that turns over lands rotated half a turn about its corner.
      if (it.turn) {
        const c = toPx(scene, it.turn.about);
        pts.forEach((p) => add([2 * c[0] - p[0], 2 * c[1] - p[1]]));
      }
    } else if (it.kind === 'seg') {
      add(toPx(scene, it.from));
      add(toPx(scene, it.to));
    } else if (it.kind === 'arm') {
      add(toPx(scene, it.at));
      add(armTip(scene, it, it.from));
      add(armTip(scene, it, it.to));
    } else if (it.kind === 'wedge') {
      const c = toPx(scene, it.at);
      arc(c, it.r, deg(it.start), deg(it.sweep));
      if (it.arms) {
        const len = armLength(scene, it);
        add(polar(c, len, deg(it.start)));
        add(polar(c, len, deg(it.start) + deg(it.sweep)));
      }
      if (it.to) arc(toPx(scene, it.to.at), it.to.r, deg(it.to.start), deg(it.sweep));
    } else if (it.kind === 'meter') {
      arc(toPx(scene, it.at), it.r, deg(it.start), deg(it.total));
    } else if (it.kind === 'disc') {
      const c = toPx(scene, it.at);
      const rr = it.r * scene.stage.map.sx;
      add([c[0] - rr, c[1] - rr]);
      add([c[0] + rr, c[1] + rr]);
    } else if (it.kind === 'walker') {
      const poly = byId(it.poly);
      if (poly?.kind === 'poly') pxPts(scene, poly.pts).forEach(add);
    }
  }
  if (xs.length === 0) return { x0: 0, y0: 0, x1: scene.stage.w, y1: scene.stage.h };
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

export interface FigureView {
  /** The drawing's scale on screen (px per unit). */
  k: number;
  /** Labels' size in the drawing's units, so they read at least `minPx` on screen. */
  px: number;
  /** The part of the drawing the svg shows (its viewBox), in the drawing's units. */
  area: Rect;
  /** Where every label goes in that area. */
  layout: Map<string, PlacedLabel>;
  /** Every label (and the sketch note) lies inside the area. */
  fits: boolean;
}

/**
 * How to show a scene's drawing in an svg of w × h px, with its labels at least `minPx` high on
 * screen (LABEL_PX in the drawing's units when that is bigger): the figure as big as the room
 * allows, in proportion and at most `kMax` px per unit, with just the room round it that its
 * labels take. The labels are placed in the whole svg, not only in the stage's own 340 × 150.
 *
 * A label's size and its distance from what it names are fixed on screen, so the room the labels
 * take round the figure hardly changes with the figure's scale: the first try gives each side
 * plenty of room, the next ones give each side what the labels placed there took.
 */
export function fitFigure(
  scene: GeoScene, itemOf: (id: string) => StageItem | undefined, w: number, h: number,
  width13: (text: string) => number, minPx = 21, kMax = 30 / LABEL_PX,
): FigureView {
  const bb = contentBox(scene);
  const bw = Math.max(40, bb.x1 - bb.x0);
  const bh = Math.max(30, bb.y1 - bb.y0);
  const outside = scene.stage.measures.filter((m) => !('inside' in m.on));
  const widest = Math.max(0, ...outside.flatMap((m) => labelTexts(scene, m)).map((t) => ((width13(t) - 9) * minPx) / LABEL_PX + 9));
  const attempt = (k: number, e: number[]): { view: FigureView; inside: boolean; next: number[] } => {
    const blockW = bw * k + e[0] + e[2];
    const blockH = bh * k + e[1] + e[3];
    const x0 = bb.x0 - (e[0] + Math.max(0, w - blockW) / 2) / k;
    const y0 = bb.y0 - (e[1] + Math.max(0, h - blockH) / 2) / k;
    const area: Rect = { x0, y0, x1: x0 + w / k, y1: y0 + h / k };
    const px = Math.max(LABEL_PX, minPx / k);
    const s = px / LABEL_PX;
    const wOf = (t: string) => ((width13(t) - 9) * px) / LABEL_PX + 9 * s;
    const layout = layoutLabels(scene, itemOf, wOf, px, area, px);
    const rects = Array.from(layout.values()).map((p) => labelRect(p, p.w, px));
    const note = sketchNote(scene, px, area);
    if (note) rects.push(note.rect);
    const pad = 2 * s;
    // (A little room over and under a label: its letters reach a little past the box the layout uses.)
    const inside = rects.every((r) => r.x0 >= area.x0 + pad && r.y0 >= area.y0 + 0.15 * px && r.x1 <= area.x1 - pad && r.y1 <= area.y1 - 0.05 * px);
    // What the labels took on each side, for the next try (never much more than a third of the room on a side:
    // a label that wants more is placed again).
    const U = rects.reduce((u, r) => ({ x0: Math.min(u.x0, r.x0 - pad), y0: Math.min(u.y0, r.y0 - pad), x1: Math.max(u.x1, r.x1 + pad), y1: Math.max(u.y1, r.y1 + pad) }), bb);
    const next = [(bb.x0 - U.x0) * k, (bb.y0 - U.y0) * k, (U.x1 - bb.x1) * k, (U.y1 - bb.y1) * k]
      .map((v, i) => Math.min((i % 2 === 0 ? w : h) * 0.42, Math.max(6, v + 4)));
    return { view: { k, px, area, layout, fits: inside }, inside, next };
  };
  const kFor = (e: number[]) => Math.max(0.15, Math.min(kMax, (w - e[0] - e[2]) / bw, (h - e[1] - e[3]) / bh));
  // Room on each side (left, top, right, bottom), px.
  let e = [Math.min(w * 0.3, widest + 1.2 * minPx), 2.2 * minPx, Math.min(w * 0.3, widest + 1.2 * minPx), 2.2 * minPx];
  let best: FigureView | null = null;
  let last: FigureView | null = null;
  for (let pass = 0; pass < 4; pass++) {
    const t = attempt(kFor(e), e);
    last = t.view;
    if (t.inside && (!best || t.view.k > best.k)) best = t.view;
    if (t.next.every((v, i) => Math.abs(v - e[i]) < 2)) break;
    e = t.next;
  }
  // Nothing fitted: the figure smaller, step by step, until its labels fit round it.
  for (let k = (last as FigureView).k * 0.92; !best && k > 0.15; k *= 0.92) {
    const t = attempt(k, e);
    if (t.inside) best = t.view;
  }
  return best ?? (last as FigureView);
}
