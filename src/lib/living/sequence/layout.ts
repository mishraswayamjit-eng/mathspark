/**
 * Where everything on the sequence strip sits, in pixels, for a board box of a given size
 * (design 1.2, 1.3 and 9). Pure, so the unit tests can prove every served scene fits a
 * phone stage (about 340 × 300) without anything a child must read going under 20px.
 *
 * The strip is one row of equal boxes (a number's size never changes its box: 405 is not
 * drawn longer than 98). Fill, growing, odd-one-out and middle-out strips that are too wide
 * carry on in a second row, with the jump across the break drawn as two half-arcs. Far terms
 * and sums never wrap: the builder has already squeezed them (a dotted run stands for the
 * boxes left out), the same on every screen.
 *
 * Above the boxes: the arcs (tier 1), and over them the long arc of a far term or the
 * rainbows of a sum. Under them: the place tags, the fix of an odd box, and on a growing
 * strip the jumps row with its little arcs. Under the strip: the working rows, as many of
 * the latest as fit.
 *
 * Type sizes are chosen from the box: the largest size from 34px down to 20px at which the
 * strip and at least one working row fit. Client-safe.
 */

import type { SequenceScene } from './types';

export interface Spot { x: number; y: number; w: number; h: number }
export interface Curve { d: string; lx: number; ly: number }

export interface SeqLayout {
  w: number;
  h: number;
  /** Everything fits at the chosen sizes (false only if even 20px will not do). */
  fits: boolean;
  boxFont: number;
  labelFont: number;
  rowFont: number;
  tagFont: number;
  boxes: Record<string, Spot & { row: number }>;
  /** The dotted runs between boxes that are not neighbours (a squeezed strip). */
  runs: Array<{ x1: number; x2: number; y: number }>;
  /** Tier-1 arcs: one curve, or two half-arcs across a break. */
  arcs: Record<string, Curve[]>;
  /** Tier-2 arcs (growing): little arcs under the jumps row. */
  tier2: Record<string, Curve[]>;
  chips: Record<string, { x: number; y: number }>;
  longArc?: Curve;
  pairs: Record<string, Curve>;
  faint: Curve[];
  tags: Record<string, { x: number; y: number }>;
  fix?: { x: number; y: number };
  /** Where the jumps row's tick goes (growing). */
  chipsTick?: { x: number; y: number };
  rowsTop: number;
  rowH: number;
  rowsFit: number;
  /** The widest working row, px, at rowFont. */
  rowsW: number;
}

const PAD = 10;
const MIN_FONT = 20;

/** Width of text in the board's extra-bold display type (a generous estimate). */
export function textW(text: string, px: number): number {
  let em = 0;
  for (const c of text) {
    if (/[0-9]/.test(c)) em += 0.6;
    else if (c === '.' || c === ',') em += 0.32;
    else if (c === '/') em += 0.42;
    else if (c === ' ') em += 0.28;
    else if (c === '(' || c === ')') em += 0.38;
    else if ('+−×÷=≠'.includes(c)) em += 0.68;
    else em += 0.62;
  }
  return Math.ceil(em * px);
}

/** The long arc's widest label ("11 jumps of +4", then "+44"). */
export function runLabels(scene: SequenceScene): string[] {
  const r = scene.run;
  if (!r) return [];
  return ['? jumps', `${r.jumps} jumps of ${r.each}`, r.total];
}

/** Text of a working row. */
export function rowText(scene: SequenceScene, l: number): string {
  return (scene.lines[l].tokens ?? []).map((t) => t.text).join(' ');
}

/** The tag under a box: "1st", "12th". */
export function tagText(pos: number): string {
  const k = pos % 100;
  const s = k >= 11 && k <= 13 ? 'th' : pos % 10 === 1 ? 'st' : pos % 10 === 2 ? 'nd' : pos % 10 === 3 ? 'rd' : 'th';
  return `${pos}${s}`;
}

const arcPath = (x1: number, x2: number, y: number, apex: number): string => {
  const cy = 2 * apex - y;
  return `M ${x1.toFixed(1)} ${y.toFixed(1)} Q ${((x1 + x2) / 2).toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y.toFixed(1)}`;
};

export function sequenceLayout(scene: SequenceScene, w: number, h: number): SeqLayout {
  const top = Math.min(34, Math.max(MIN_FONT, Math.round(Math.min(w / 15, h / 13))));
  // One row before two; roomy spacing before tight; each from the largest type down.
  let last: SeqLayout | null = null;
  for (const wrap of [false, true]) {
    for (const tight of [false, true]) {
      for (let f = top; f >= MIN_FONT; f--) {
        const lay = attempt(scene, w, h, f, tight, wrap);
        if (lay.fits) return lay;
        last = lay;
      }
    }
  }
  return last ?? attempt(scene, w, h, MIN_FONT, true, true);
}

function attempt(scene: SequenceScene, w: number, h: number, boxFont: number, tight: boolean, wrap: boolean): SeqLayout {
  const labelFont = Math.max(MIN_FONT, Math.round(boxFont * 0.8));
  const rowFont = Math.max(MIN_FONT, Math.round(boxFont * 0.88));
  // A place tag is a number a child reads ("25th"): never under 20px (number round three; it was 15).
  const tagFont = Math.max(MIN_FONT, Math.round(boxFont * 0.62));
  const labelH = Math.round(labelFont * (tight ? 1.05 : 1.2));
  const boxH = Math.round(boxFont * (tight ? 1.4 : 1.6));
  const avail = w - 2 * PAD;

  const boxes = [...scene.boxes].sort((a, b) => a.pos - b.pos);
  const texts = boxes.map((b) => b.text).concat(['?']);
  const boxW = Math.max(Math.round(boxFont * (tight ? 1.4 : 1.7)), ...texts.map((t) => textW(t, boxFont) + Math.round(boxFont * (tight ? 0.3 : 0.7))));
  const labels = scene.arcs.filter((a) => a.tier === 1).map((a) => textW(a.text, labelFont));
  const gap = Math.max(Math.round(boxFont * (tight ? 0.25 : 0.4)), (labels.length ? Math.max(...labels) : 0) + (tight ? 4 : 8) - boxW);
  const runW = Math.round(boxFont * (tight ? 0.9 : 1.6));
  const isRun = (i: number) => i > 0 && boxes[i].pos !== boxes[i - 1].pos + 1;
  const widthOf = (from: number, to: number) => {
    let x = 0;
    for (let i = from; i < to; i++) x += (i > from ? gap + (isRun(i) ? runW + gap : 0) : 0) + boxW;
    return x;
  };
  const wraps = wrap && scene.mode !== 'far' && scene.mode !== 'sum';
  let split = boxes.length;
  if (wraps && widthOf(0, boxes.length) > avail) split = Math.ceil(boxes.length / 2);
  const rowsOfStrip = split < boxes.length ? 2 : 1;

  // Bands, top to bottom, for each strip row.
  const growing = scene.mode === 'growing';
  // Built mode (number round three): one or two rows of chips under the boxes.
  const builtRows = scene.mode === 'built' ? (scene.built?.rows.length ?? 1) : 0;
  const tagged = new Set(scene.tagged);
  const hasTags = tagged.size > 0 || scene.mode === 'odd';
  const tagH = hasTags ? Math.round(MIN_FONT * 1.3) : 0;
  const arcRise = Math.round(boxFont * (tight ? 0.35 : 0.55));
  const tier1Band = scene.arcs.some((a) => a.tier === 1) ? arcRise + labelH + 2 : 4;
  const levels = scene.mode === 'sum' ? scene.pairs.length + (scene.pairs.length >= 2 ? 1 : 0) : 0;
  const levelStep = labelH + 4;
  // The long arc and the rainbows share the room above the arcs (a sum's long arc gives way to its rainbows).
  const extraTop = Math.max(scene.run ? labelH + Math.round(boxFont * 0.5) : 0, levels * levelStep);
  const chipH = growing || builtRows ? Math.round(labelFont * (tight ? 1.2 : 1.45)) : 0;
  const dip = Math.round(boxFont * (tight ? 0.25 : 0.35));
  const tier2Band = (growing || builtRows) && scene.arcs.some((a) => a.tier === 2) ? dip + labelH : 0;
  const chipGap = tight ? 3 : 6;
  const rowBlock = tier1Band + boxH + tagH + (growing ? chipH + chipGap + tier2Band : 0) + builtRows * (chipH + chipGap + tier2Band);

  const out: SeqLayout = {
    w, h, fits: true, boxFont, labelFont, rowFont, tagFont,
    boxes: {}, runs: [], arcs: {}, tier2: {}, chips: {}, pairs: {}, faint: [], tags: {},
    rowsTop: 0, rowH: Math.round(rowFont * 1.5), rowsFit: 0, rowsW: 0,
  };

  // Boxes.
  for (let r = 0; r < rowsOfStrip; r++) {
    const from = r === 0 ? 0 : split;
    const to = r === 0 ? split : boxes.length;
    const width = widthOf(from, to);
    let x = PAD + Math.max(0, (avail - width) / 2);
    const y0 = PAD + (r === 0 ? extraTop : extraTop + rowBlock + 8);
    const by = y0 + tier1Band;
    for (let i = from; i < to; i++) {
      if (i > from && isRun(i)) {
        out.runs.push({ x1: x + 4, x2: x + gap + runW - 4, y: by + boxH / 2 });
        x += gap + runW;
      }
      if (i > from) x += gap;
      out.boxes[boxes[i].id] = { x, y: by, w: boxW, h: boxH, row: r };
      x += boxW;
    }
    if (width > avail + 0.5) out.fits = false;
  }
  const B = (id: string) => out.boxes[id];
  const cx = (id: string) => B(id).x + B(id).w / 2;

  // Tier-1 arcs.
  for (const a of scene.arcs.filter((x) => x.tier === 1)) {
    const fa = B(a.from);
    const tb = B(a.to);
    if (!fa || !tb) { out.fits = false; continue; }
    const inset = boxW * 0.16;
    if (fa.row === tb.row) {
      const x1 = cx(a.from) + inset;
      const x2 = cx(a.to) - inset;
      const y = fa.y - 2;
      const apex = y - arcRise;
      out.arcs[a.id] = [{ d: arcPath(x1, x2, y, apex), lx: (x1 + x2) / 2, ly: apex - labelH / 2 - 1 }];
    } else {
      // Across the break: out of the end of row 1, into the start of row 2.
      const y1 = fa.y - 2;
      const y2 = tb.y - 2;
      const xe = w - PAD / 2;
      const xs = PAD / 2;
      const x1 = cx(a.from) + inset;
      const x2 = cx(a.to) - inset;
      out.arcs[a.id] = [
        { d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${((x1 + xe) / 2).toFixed(1)} ${(y1 - 2 * arcRise).toFixed(1)} ${xe.toFixed(1)} ${(y1 - arcRise * 0.6).toFixed(1)}`, lx: Math.min(xe - textW(a.text, labelFont) / 2, (x1 + xe) / 2 + 4), ly: y1 - arcRise - labelH / 2 - 1 },
        { d: `M ${xs.toFixed(1)} ${(y2 - arcRise * 0.6).toFixed(1)} Q ${((xs + x2) / 2).toFixed(1)} ${(y2 - 2 * arcRise).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, lx: Math.max(xs + textW(a.text, labelFont) / 2, (xs + x2) / 2 - 4), ly: y2 - arcRise - labelH / 2 - 1 },
      ];
    }
  }

  // Tags and the fix, under their boxes.
  for (const id of scene.tagged) if (B(id)) out.tags[id] = { x: cx(id), y: B(id).y + boxH + tagH / 2 + 1 };
  const odd = scene.boxes.find((b) => b.role === 'odd');
  if (odd && B(odd.id)) out.fix = { x: cx(odd.id), y: B(odd.id).y + boxH + tagH / 2 + 1 };

  // The jumps row and its little arcs (growing); built mode's rows under the boxes.
  if (growing || builtRows) {
    for (const c of scene.chips) {
      if (builtRows) {
        const fa = c.under ? B(c.under) : undefined;
        if (!fa || c.row === undefined) { out.fits = false; continue; }
        out.chips[c.id] = { x: cx(c.under!), y: fa.y + boxH + tagH + chipGap + chipH / 2 + c.row * (chipH + chipGap + tier2Band) };
        continue;
      }
      const k = Number(c.id.replace(/^c/, ''));
      const a = scene.boxes.find((b) => b.pos === k);
      const b = scene.boxes.find((x) => x.pos === k + 1);
      if (!a || !b || !B(a.id) || !B(b.id)) { out.fits = false; continue; }
      const fa = B(a.id);
      const tb = B(b.id);
      const y = fa.y + boxH + tagH + chipGap + chipH / 2;
      out.chips[c.id] = fa.row === tb.row ? { x: (cx(a.id) + cx(b.id)) / 2, y } : { x: Math.min(w - PAD - chipH / 2, fa.x + fa.w + gap / 2 + chipH / 2), y };
    }
    for (const a of scene.arcs.filter((x) => x.tier === 2)) {
      const c1 = out.chips[a.from];
      const c2 = out.chips[a.to];
      if (!c1 || !c2) { out.fits = false; continue; }
      const y1 = c1.y + chipH / 2;
      const y2 = c2.y + chipH / 2;
      if (Math.abs(y1 - y2) < 1 && c2.x > c1.x) {
        const x1 = c1.x + 6;
        const x2 = c2.x - 6;
        out.tier2[a.id] = [{ d: arcPath(x1, x2, y1, y1 + dip), lx: (x1 + x2) / 2, ly: y1 + dip + labelH / 2 }];
      } else {
        out.tier2[a.id] = [
          { d: arcPath(c1.x + 6, w - PAD / 2, y1, y1 + dip), lx: Math.min(w - PAD - textW(a.text, labelFont) / 2, (c1.x + w) / 2), ly: y1 + dip + labelH / 2 },
          { d: arcPath(PAD / 2, c2.x - 6, y2, y2 + dip), lx: Math.max(PAD + textW(a.text, labelFont) / 2, (PAD + c2.x) / 2), ly: y2 + dip + labelH / 2 },
        ];
      }
    }
    const lastChip = scene.chips[scene.chips.length - 1];
    if (lastChip && out.chips[lastChip.id]) out.chipsTick = { x: Math.min(w - PAD - 10, out.chips[lastChip.id].x + chipH), y: out.chips[lastChip.id].y };
  }

  // The long arc of a far term.
  if (scene.run && B(scene.run.from) && B(scene.run.to)) {
    const y = B(scene.run.from).y - 2;
    const apex = PAD + labelH + 2;
    const x1 = cx(scene.run.from);
    const x2 = cx(scene.run.to);
    const widest = Math.max(...runLabels(scene).map((t) => textW(t, labelFont)));
    const lx = Math.min(w - PAD - widest / 2, Math.max(PAD + widest / 2, (x1 + x2) / 2));
    out.longArc = { d: arcPath(x1, x2, y, apex), lx, ly: apex - labelH / 2 - 1 };
    if (widest > avail) out.fits = false;
  }

  // Rainbows of a sum, the outer pair highest.
  if (scene.pairs.length) {
    scene.pairs.forEach((p, i) => {
      if (!B(p.a) || !B(p.b)) { out.fits = false; return; }
      const y = B(p.a).y - 2;
      const apex = PAD + i * levelStep + labelH + 2;
      const x1 = cx(p.a) - boxW * 0.1;
      const x2 = cx(p.b) + boxW * 0.1;
      out.pairs[p.id] = { d: arcPath(x1, x2, y, apex), lx: (x1 + x2) / 2, ly: apex - labelH / 2 - 1 };
    });
    // "And so on, working inwards": one faint rainbow inside the last pair drawn.
    const inner = scene.pairs[scene.pairs.length - 1];
    const ia = boxes.findIndex((b) => b.id === inner?.a);
    const ib = boxes.findIndex((b) => b.id === inner?.b);
    if (ia >= 0 && ib > ia + 2) {
      const a = boxes[ia + 1].id;
      const b = boxes[ib - 1].id;
      const y = B(a).y - 2;
      const apex = PAD + scene.pairs.length * levelStep + labelH + 2;
      out.faint.push({ d: arcPath(cx(a) - boxW * 0.1, cx(b) + boxW * 0.1, y, Math.min(apex, y - arcRise)), lx: (cx(a) + cx(b)) / 2, ly: apex });
    }
  }

  // Working rows.
  const stripBottom = PAD + extraTop + rowsOfStrip * rowBlock + (rowsOfStrip - 1) * 8;
  out.rowsTop = stripBottom + 8;
  const rowLines = scene.lines.map((l, i) => (l.tokens ? i : -1)).filter((i) => i >= 0);
  out.rowsW = Math.max(0, ...rowLines.map((l) => textW(rowText(scene, l), rowFont) + rowFont * 1.6));
  out.rowsFit = Math.max(0, Math.floor((h - out.rowsTop - PAD / 2) / out.rowH));
  if (rowLines.length > 0 && out.rowsFit < 1) out.fits = false;
  if (out.rowsW > avail) out.fits = false;
  if (stripBottom > h) out.fits = false;
  return out;
}
