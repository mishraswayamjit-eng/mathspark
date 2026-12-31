/**
 * Where everything sits on the factor tree board, worked out once per scene so that
 * nothing on the board ever shifts (each animation is one journey to a fixed place).
 * In board units: the board is BOARD_W wide and the view scales it to the phone.
 *
 *   trees      side by side, first number on the left; the same "caterpillar" shape as
 *              the static factor tree figure (each prime off to the left, the rest on
 *              down to the right)
 *   primes     the two prime lines, one under the other
 *   venn       two overlapping ellipses, chips in fixed slots
 *   rows       the answer line, the result and the checks under the Venn: the product and
 *              "HCF = 8" share a line when they fit, and so do the two checks, so the Venn,
 *              the answer and both checks can all be seen at once on a phone
 *
 * Pure and client-safe; the unit tests check nothing overlaps.
 */

import type { FactorLine, FactorScene, Region, Side } from './types';
import { divLayout } from './divLayout';
import type { DivScene } from './divTypes';

export const BOARD_W = 360;
/** Rows of a tree. */
const DY = 38;
const TREE_TOP = 24;
/** Height of a written row. */
const ROW = 42;
/** Height of a row under the Venn, and the extra room over a check that holds a working note. */
const ROW_LOW = 36;
const NOTE_ROOM = 14;
/** Room between two rows sharing a line, and how wide a line may be. */
const ROW_GAP = 26;
const LINE_MAX = BOARD_W - 12;
/**
 * The most board height the view promises to show at once: a phone's 224px board at the
 * scale a 390px phone gives it. Taller ends (a long LCM line) keep the chips and the newest
 * row in view instead of shrinking the board further.
 */
export const FIT_MAX = 258;

export interface Pt {
  x: number;
  y: number;
}

export interface Ellipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface FactorLayout {
  width: number;
  height: number;
  nodes: Record<string, Pt>;
  /** Centre line of each written row, by line index. */
  rows: Record<number, number>;
  /** Centre of each written row's text, by line index (the board's middle unless two rows share a line). */
  rowX: Record<number, number>;
  venn: {
    left: Ellipse;
    right: Ellipse;
    /** The numbers above the circles. */
    labels: [Pt, Pt];
    /** Room for a short note at the top inside each circle, and under each circle. */
    notes: [Pt, Pt];
    below: [Pt, Pt];
    /** Where one extra chip can sit in the middle without covering a slot. */
    spare: Pt;
    middle: Ellipse;
  };
  chips: Record<string, Pt>;
  /** Where the camera looks for each line (its middle). */
  lineY: Record<number, number>;
  /**
   * How much height the board should show at once (up to FIT_MAX): both prime lines with
   * the Venn, and the Venn's labels with every row under it. A wide phone's board grows
   * wider but not taller, so the view scales the board down to fit this.
   */
  fit: number;
}

const VENN_RX = 100;
const VENN_RY = 66;
const CENTRES: [number, number] = [128, 232];

/** Chip slots for one side, relative to the board's centre line (x) and the Venn's middle (y). */
const LEFT_SLOTS: Array<[number, number]> = [[100, 0], [70, 0], [86, -32], [86, 32], [116, -32], [116, 32]];
const MIDDLE_SLOTS: Record<number, Array<[number, number]>> = {
  1: [[180, 0]],
  2: [[180, -17], [180, 17]],
  3: [[166, -17], [194, -17], [180, 17]],
  4: [[166, -17], [194, -17], [166, 17], [194, 17]],
};

/** Where k chips sit in the middle of the Venn (k up to 4), around its centre. */
export function middleSlots(k: number, cy: number): Pt[] {
  return (MIDDLE_SLOTS[k] ?? []).map(([x, y]) => ({ x, y: cy + y }));
}

export function factorLayout(scene: FactorScene): FactorLayout {
  // The older guard (livingFactorsGuard.test.ts) asks for this geometry for every scene the
  // board serves. The strip and the sieve have their own (divLayout.ts): it gets that instead.
  const goal = (scene as { goal: string }).goal;
  if (goal === 'strip' || goal === 'sieve') return divLayout(scene as unknown as DivScene) as unknown as FactorLayout;
  const nodes: Record<string, Pt> = {};
  let treeRows = 0;
  for (const s of [0, 1] as Side[]) {
    // The chain of splits: root, then each rest.
    const chain = [scene.nodes.find((n) => n.of === s && !n.parent)];
    for (;;) {
      const last = chain[chain.length - 1];
      const rest = last && scene.nodes.find((n) => n.parent === last.id && n.kind === 'rest');
      if (!rest) break;
      chain.push(rest);
    }
    const splits = chain.length - 1;
    treeRows = Math.max(treeRows, splits);
    const cx = s === 0 ? BOARD_W / 4 : (BOARD_W * 3) / 4;
    const dx = splits === 0 ? 0 : Math.min(30, 140 / (splits + 1));
    const rootX = cx - ((splits - 1) * dx) / 2;
    chain.forEach((n, i) => {
      if (!n) return;
      nodes[n.id] = { x: splits === 0 ? cx : rootX + i * dx, y: TREE_TOP + i * DY };
      const prime = scene.nodes.find((k) => k.parent === n.id && k.kind === 'prime');
      if (prime) nodes[prime.id] = { x: rootX + (i - 1) * dx, y: TREE_TOP + (i + 1) * DY };
    });
  }
  const treesBottom = TREE_TOP + treeRows * DY + 20;

  const rows: Record<number, number> = {};
  const lineY: Record<number, number> = {};
  lineY[0] = lineY[2] = (TREE_TOP + treesBottom) / 2;
  rows[1] = treesBottom + ROW / 2;
  rows[3] = rows[1] + ROW;
  lineY[1] = rows[1];
  lineY[3] = rows[3];

  // Tight enough that both prime lines and the whole Venn fit a phone's board together.
  const labelY = rows[3] + ROW / 2 + 9;
  const cy = labelY + 12 + VENN_RY;
  const left: Ellipse = { cx: CENTRES[0], cy, rx: VENN_RX, ry: VENN_RY };
  const right: Ellipse = { cx: CENTRES[1], cy, rx: VENN_RX, ry: VENN_RY };
  lineY[4] = cy - 10;

  const chips: Record<string, Pt> = {};
  const inRegion = (r: Region) => scene.chips.filter((c) => c.region === r);
  const middle = inRegion('both');
  (MIDDLE_SLOTS[middle.length] ?? []).forEach(([x, y], i) => { chips[middle[i].id] = { x, y: cy + y }; });
  inRegion('left').forEach((c, i) => {
    const slot = LEFT_SLOTS[i];
    if (slot) chips[c.id] = { x: slot[0], y: cy + slot[1] };
  });
  inRegion('right').forEach((c, i) => {
    const slot = LEFT_SLOTS[i];
    if (slot) chips[c.id] = { x: BOARD_W - slot[0], y: cy + slot[1] };
  });

  const rowX: Record<number, number> = {};
  for (const l of Object.keys(rows)) rowX[Number(l)] = BOARD_W / 2;
  let y = cy + VENN_RY + 10;
  let l = 5;
  while (l < scene.lines.length) {
    const line = scene.lines[l];
    const next = scene.lines[l + 1];
    // Two rows on one line: the product and its result, or two checks.
    const pair = next !== undefined && (
      (line.kind === 'product' && next.kind === 'result') || (line.kind === 'check' && next.kind === 'check')
    );
    const notes = [line, ...(pair ? [next] : [])].some((x) => x.frames.some((f) => (f.notes ?? []).length > 0));
    const top = y + (notes ? NOTE_ROOM : 0);
    const w = rowWidth(line);
    const w2 = pair ? rowWidth(next) : 0;
    if (pair && line.kind === 'check' ? Math.max(w, w2) <= LINE_MAX / 2 - ROW_GAP / 2 : pair && w + ROW_GAP + w2 <= LINE_MAX) {
      // Checks: one to each half. The product and its result: side by side, centred together.
      const [xa, xb] = line.kind === 'check'
        ? [BOARD_W / 4, (BOARD_W * 3) / 4]
        : [(BOARD_W - w - ROW_GAP - w2) / 2 + w / 2, (BOARD_W + w + ROW_GAP + w2) / 2 - w2 / 2];
      rows[l] = rows[l + 1] = top + ROW_LOW / 2;
      rowX[l] = xa + textShift(line);
      rowX[l + 1] = xb + textShift(next);
      lineY[l] = lineY[l + 1] = rows[l];
      l += 2;
    } else {
      rows[l] = top + ROW_LOW / 2;
      rowX[l] = BOARD_W / 2 + textShift(line);
      lineY[l] = rows[l];
      l += 1;
    }
    y = top + ROW_LOW;
  }

  const last = scene.lines.length - 1;
  const vennView = cy + VENN_RY + 4 - (rows[1] - 16);
  const endView = (rows[last] ?? cy) + 16 - (labelY - 12);
  const fit = Math.min(FIT_MAX, Math.max(vennView, endView));

  return {
    width: BOARD_W,
    height: y + 24,
    fit,
    nodes,
    rows,
    rowX,
    venn: {
      left,
      right,
      labels: [{ x: CENTRES[0] - 30, y: labelY }, { x: CENTRES[1] + 30, y: labelY }],
      notes: [{ x: CENTRES[0] - 10, y: cy - 56 }, { x: CENTRES[1] + 10, y: cy - 56 }],
      below: [{ x: CENTRES[0] - 28, y: cy + VENN_RY + 14 }, { x: CENTRES[1] + 28, y: cy + VENN_RY + 14 }],
      spare: { x: BOARD_W / 2, y: cy + 42 },
      middle: { cx: BOARD_W / 2, cy, rx: 30, ry: 54 },
    },
    chips,
    lineY,
  };
}

/**
 * How wide a written row is on the board (board units), worked out from its text: the
 * numbers and signs at 19px, the words at 16px, the gaps between them, plus the ring round
 * a result and the tick after a check. On the generous side, so two rows sharing a line
 * never touch.
 */
export function rowWidth(line: FactorLine): number {
  const tokens = line.tokens ?? [];
  const text = tokens.reduce((w, t) => w + t.text.length * (t.role === 'label' ? 11.5 : 12.2), 0);
  const gaps = Math.max(0, tokens.length - 1) * 5.4;
  const extra = line.kind === 'result' ? 34 : line.kind === 'check' ? 30 : 0;
  return Math.ceil(text + gaps + extra);
}

/** A check's tick hangs off its right end: the text sits a little left, so the two are centred. */
function textShift(line: FactorLine): number {
  return line.kind === 'check' ? -15 : 0;
}
