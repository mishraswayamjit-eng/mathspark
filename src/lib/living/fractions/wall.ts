/**
 * How the fraction wall lays its bars along the page, and where a plumb line falls. The view
 * (src/components/living/fractions/FractionsBoard.tsx) draws from these numbers and the truth
 * rules (wallProblems, run with fractionsProblems) check them, so what is checked is what is
 * drawn.
 *
 * Two ways to lay a bar of more than one whole:
 *   stacked  each whole is its own tape, the second under the first (a sum over 1). Every whole
 *            is the same width and starts at the same left edge.
 *   line     every bar on ONE scale, long enough for the longest bar: a bar past one whole goes
 *            on along the same line past the "1" mark (its second whole drawn up to the end of
 *            its shading). Used whenever a plumb line, or a missed choice's ghost, compares a bar
 *            of more than one whole: on two lines its end would be measured from the wrong edge
 *            (nine eighths would end at the one-eighth mark).
 *
 * Positions are in wholes from the bars' common left edge, exactly. Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TapeBar, TapeTone } from '../tape/layout';
import { barReach, fracBoardAt, pictureValue, pieceRuns, tapeBarsOf } from './board';
import type { BarPicture, FractionsScene, Picture } from './types';

export type WallMode = 'stacked' | 'line';

/** Where something sits on a bar: on which of its tapes (0, or 1 for a stacked second whole), how far along. */
export interface WallAt {
  tape: 0 | 1;
  at: Q;
}

/** A plumb line as drawn: from the end of `from`'s shading, down (or up) through `to`. */
export interface PlumbGeom {
  /** The line and frame that draw it. */
  line: number;
  frame: number;
  /** The row it falls from, and the row it passes through (-1: a missed choice's ghost). */
  from: number;
  to: number;
  /** Where the line is drawn. */
  marker: WallAt;
  /** Where each bar's shading ends, as drawn: [from, to]. */
  ends: [WallAt, WallAt];
}

const isBar = (p: Picture | null | undefined): p is BarPicture => !!p && p.kind === 'bar';

/** The comparisons a scene draws: every plumb line, and every missed choice's ghost against its row. */
function comparisons(scene: FractionsScene): Array<{ line: number; frame: number; from: number; to: number; p1: Picture | null; p2: Picture | null }> {
  const out: Array<{ line: number; frame: number; from: number; to: number; p1: Picture | null; p2: Picture | null }> = [];
  scene.lines.forEach((ln, l) => ln.frames.forEach((f, i) => {
    if (!f.lineUp && !f.ask?.breaks) return;
    const st = fracBoardAt(scene, { line: l, frame: i });
    if (f.lineUp) {
      const [a, b] = f.lineUp.rows;
      out.push({ line: l, frame: i, from: a, to: b, p1: st.lines[a]?.picture ?? null, p2: st.lines[b]?.picture ?? null });
    }
    for (const br of Object.values(f.ask?.breaks ?? {})) {
      out.push({ line: l, frame: i, from: br.against, to: -1, p1: st.lines[br.against]?.picture ?? null, p2: br.picture });
    }
  }));
  return out;
}

/** 'line' when a comparison involves a bar of more than one whole; else 'stacked'. */
export function wallMode(scene: FractionsScene): WallMode {
  for (const c of comparisons(scene)) {
    for (const p of [c.p1, c.p2]) if (isBar(p) && p.wholes === 2) return 'line';
  }
  return 'stacked';
}

/** A bar's drawn length on the line, in wholes: its first whole, then its second up to the end of its shading. */
export function lineLength(p: BarPicture): Q {
  const r = barReach(p);
  return R.cmp(r, R.ONE) > 0 ? r : R.ONE;
}

/** How long the scale is, in wholes: one whole when stacked; on a line, the longest bar the scene draws (ghosts too). */
export function wallReach(scene: FractionsScene, mode: WallMode = wallMode(scene)): Q {
  if (mode === 'stacked') return R.ONE;
  let most = R.ONE;
  const look = (p: Picture | undefined) => { if (isBar(p) && R.cmp(lineLength(p), most) > 0) most = lineLength(p); };
  for (const ln of scene.lines) for (const f of ln.frames) {
    look(f.picture);
    for (const br of Object.values(f.ask?.breaks ?? {})) look(br.picture);
  }
  return most;
}

/** Where a bar's shading (what it is worth) ends, as it is drawn. */
export function shadingEnd(p: BarPicture, mode: WallMode): WallAt {
  const v = pictureValue(p);
  if (mode === 'stacked' && p.wholes === 2 && R.cmp(v, R.ONE) > 0) return { tape: 1, at: R.sub(v, R.ONE) };
  return { tape: 0, at: v };
}

/** Where the "1" mark goes on a bar laid on a line, in wholes; null when the bar is not past one whole. */
export function oneMark(p: Picture, mode: WallMode): Q | null {
  if (mode !== 'line' || !isBar(p) || R.cmp(lineLength(p), R.ONE) <= 0) return null;
  return R.ONE;
}

/**
 * The tapes a picture is drawn as. Stacked: one tape per whole (tapeBarsOf). On a line: one
 * tape, the first whole's pieces then the second whole's up to the end of its shading, with
 * the same part ids (`<id>w1p<i>` for the second whole), so moves find the same pieces.
 */
export function wallTapes(p: Picture, id: string, mode: WallMode): TapeBar[] {
  if (mode === 'stacked' || p.kind !== 'bar' || p.wholes === 1) return tapeBarsOf(p, id);
  const inks = pieceRuns(p.runs);
  const count = Math.max(p.parts, inks.length);
  return [{
    id: `${id}w0`,
    parts: Array.from({ length: count }, (_, k) => {
      const r = inks[k];
      return { id: `${id}w${Math.floor(k / p.parts)}p${k % p.parts}`, units: R.q(1, p.parts), tone: (r ? r.ink : 'plain') as TapeTone };
    }),
  }];
}

/** Every plumb line (and ghost line) the scene draws, laid out in `mode`. */
export function plumbsOf(scene: FractionsScene, mode: WallMode = wallMode(scene)): PlumbGeom[] {
  const out: PlumbGeom[] = [];
  for (const c of comparisons(scene)) {
    if (!isBar(c.p1) || !isBar(c.p2)) continue;
    const e1 = shadingEnd(c.p1, mode);
    const e2 = shadingEnd(c.p2, mode);
    out.push({ line: c.line, frame: c.frame, from: c.from, to: c.to, marker: e1, ends: [e1, e2] });
  }
  return out;
}

/**
 * The wall's truth rule for comparisons: every bar compared is measured on one common scale
 * (its filled length is its value, on its first line, from the common left edge), and the
 * plumb line falls exactly at the value of the bar it drops from, the value the line beside
 * it names. On a line, no bar is longer than the scale.
 */
export function wallProblems(scene: FractionsScene, mode: WallMode = wallMode(scene), plumbs: PlumbGeom[] = plumbsOf(scene, mode)): string[] {
  const out: string[] = [];
  const pics = new Map(comparisons(scene).map((c) => [`${c.line}:${c.frame}:${c.from}:${c.to}`, c]));
  for (const g of plumbs) {
    const c = pics.get(`${g.line}:${g.frame}:${g.from}:${g.to}`);
    const where = `line ${g.line + 1}, move ${g.frame + 1}`;
    if (!c || !isBar(c.p1) || !isBar(c.p2)) { out.push(`${where}: a plumb line with no bars to compare`); continue; }
    const v1 = pictureValue(c.p1);
    const v2 = pictureValue(c.p2);
    const toName = g.to < 0 ? 'the ghost' : `row ${g.to + 1}`;
    if (g.marker.tape !== 0 || !R.eq(g.marker.at, v1)) out.push(`${where}: the plumb line does not fall at ${R.toNumber(v1)} wholes on one scale (row ${g.from + 1}'s value)`);
    if (g.ends[0].tape !== 0 || !R.eq(g.ends[0].at, v1)) out.push(`${where}: row ${g.from + 1}'s shading is not drawn to its value on one scale`);
    if (g.ends[1].tape !== 0 || !R.eq(g.ends[1].at, v2)) out.push(`${where}: ${toName}'s shading is not drawn to its value on one scale`);
  }
  if (mode === 'line') {
    const reach = wallReach(scene, mode);
    for (const ln of scene.lines) for (const f of ln.frames) {
      for (const p of [f.picture, ...Object.values(f.ask?.breaks ?? {}).map((b) => b.picture)]) {
        if (isBar(p) && R.cmp(lineLength(p), reach) > 0) out.push('a bar runs past the end of the scale');
      }
    }
  }
  return Array.from(new Set(out));
}
