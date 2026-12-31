/**
 * Where everything on the ledger board goes, for a box of a given size: the scale (rupees
 * per pixel, one for every bar), the rows, the account book, the per-cent panel, and the font
 * of every piece of text. The view draws from this and the truth rules check it (checks.ts),
 * so what is checked is what is drawn: nothing a child reads is under 20px, nothing spills
 * out of the box, no drawn part is under 6px.
 *
 * Two arrangements:
 *   column  (phone, tablet): the note, the bars, the brace, then the book under them (the
 *           per-cent panel takes the book's place once the per cent starts);
 *   side    (from SIDE_FROM wide): the picture on the left with the per-cent panel under
 *           it, and the book in a column on the right.
 *
 * Text widths are estimated on the safe side (Nunito digits are about 0.6em). Pure,
 * client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { money } from './money';
import type { BookEntry, LedgerScene } from './types';

export const PHONE = { w: 340, h: 288 };
export const TABLET = { w: 600, h: 400 };
export const LAPTOP = { w: 830, h: 530 };
/** Every size the truth rules check a scene at. */
export const SIZES = [PHONE, TABLET, LAPTOP] as const;

/** No drawn part is thinner than this. */
export const MIN_PART = 6;
/** The smallest font for anything a child reads. Bar names, column titles and the note are quiet (15px). */
export const MIN_READ = 20;
export const QUIET = 15;
/** From this width the book moves into a side column. */
export const SIDE_FROM = 760;
export const PAD = 10;

/** Estimated width of a line of text at a font size (bold, on the safe side). */
export function textWidth(text: string, px: number): number {
  let w = 0;
  for (const ch of text) {
    if (ch === ' ') w += 0.3;
    else if (/[.,:]/.test(ch)) w += 0.3;
    else if (/[a-z]/.test(ch)) w += 0.56;
    else if (/[A-Z]/.test(ch)) w += 0.7;
    else w += 0.63;
  }
  return Math.ceil(w * px);
}

function sideColumn(w: number): number {
  return Math.max(260, Math.min(340, Math.round(w * 0.36)));
}

/** The length of the longest bar, for a box this wide: what fixes the scale. */
export function barLength(w: number): number {
  if (w >= SIDE_FROM) return Math.round(w - sideColumn(w) - PAD * 4 - 8);
  return Math.round(w - PAD * 2 - 16);
}

/** Rupees to pixels on this box. */
export function pxPer(scene: Pick<LedgerScene, 'bars'>, w: number): number {
  const most = Math.max(...scene.bars.map((b) => R.toNumber(b.total)));
  return barLength(w) / most;
}

export interface Box { x: number; y: number; w: number; h: number }

export interface BookRow {
  entry: string;
  text: string;
  px: number;
  x: number;
  y: number;
  w: number;
}

/** A part of a bar as drawn: where it is, and its value as written. */
export interface PieceGeom {
  item: string;
  x: number;
  w: number;
  /** The part's value: "diyas ₹600", "₹600" or "600" inside it, or "₹600" under it when the part is too thin. */
  text: string;
  inside: boolean;
  /** Where the text starts, and its width (estimated on the safe side). */
  labelX: number;
  labelW: number;
  /**
   * Inside text is centred in this span of the part: the whole part, or the side of the drop
   * line with room for it when the drop line crosses the part (so the line never runs through
   * the value).
   */
  roomX: number;
  roomW: number;
}

/** Room kept between the drop line and a value written inside a part it crosses. */
export const DROP_CLEAR = 4;

/** Whether a value centred in the span [x, x + w] would have the drop line (at cut) through it. */
export function crossesDrop(text: string, row: number, x: number, w: number, cut: number): boolean {
  const tw = textWidth(text, row);
  const l = x + (w - tw) / 2;
  return l < cut + DROP_CLEAR && l + tw > cut - DROP_CLEAR;
}

/** A chip as drawn: in the name row, over the part it counts. */
export interface ChipGeom {
  chip: string;
  item: string;
  x: number;
  w: number;
}

export interface BarRow {
  bar: string;
  /** The name row: the name (quiet), the chips over the parts they count, the total over the bar's right end. */
  nameY: number;
  nameH: number;
  barY: number;
  barH: number;
  /** Every part, with where its value is written. */
  pieces: PieceGeom[];
  /** The row under the bar for the values of parts too thin to hold them; null when every value fits inside. */
  calloutY: number | null;
  /** That row is the bar's own; false when (under the last bar) it is the gap's row, the values clear of the brace and its value. */
  ownRow: boolean;
  /** The chips that fit over their parts. A chip that does not fit is not drawn (its line is in the book). */
  chips: ChipGeom[];
  totalX: number;
  totalW: number;
}

export interface PanelGeom {
  box: Box;
  /** The copy of the base bar (cut into parts, or a ruler of tens). */
  stripY: number;
  stripH: number;
  /** The copy of the gap, under it. */
  copyY: number;
  /** The per cent written at the end of the gap copy. */
  pctX: number;
  cardY: number;
  workY: number;
}

export interface LedgerLayout {
  mode: 'column' | 'side';
  w: number;
  h: number;
  scale: number;
  /** Left edge of every bar. */
  x0: number;
  /** Right edge of the picture. */
  right: number;
  noteY: number | null;
  bars: BarRow[];
  /** The brace row under the bars, and where the gap's value is written in it. */
  braceY: number;
  braceH: number;
  gapX: number;
  gapW: number;
  book: Box;
  /** Column titles (tall boxes only). */
  columns: Array<{ col: 'out' | 'in'; x: number; w: number; y: number; title: string }>;
  rows: BookRow[];
  panel: PanelGeom | null;
  /** Big numbers: totals, the gap, the ringed answer. */
  big: number;
  /** Book rows, chips, the card. */
  row: number;
  rowH: number;
  problems: string[];
}

/** What the board shows at a moment (from board.ts), as far as layout needs it. */
export interface LayoutState {
  book: string[];
  percentStarted: boolean;
  hasNote: boolean;
  active: 'out' | 'in' | 'work';
}

/** The text a book row shows: the entry's own text if it fits, else a shorter true form. */
export function rowText(entry: BookEntry, px: number, width: number): string | null {
  const options = [entry.text];
  if (entry.kind === 'total' && entry.value) options.push(`total ${money(entry.value)}`);
  if (entry.kind === 'item' && entry.value) options.push(money(entry.value) as string);
  for (const o of options) if (o && textWidth(o, px) <= width) return o;
  return null;
}

/** The ring around a ringed value adds this much on each side. */
export const RING_PAD = 7;

/** Room a value written inside a part needs besides its text (the part's edge and a little air). */
export const INSIDE_PAD = 8;
/** The same for a value in digits alone (no ₹, no word). */
export const PLAIN_PAD = 4;
/** Space between two values written under a bar. */
export const CALLOUT_GAP = 6;
/** The row under a bar for thin parts' values: a short tick from the part, then the value. */
export function calloutHeight(row: number): number {
  return row + 8;
}

/** The value written inside a part this wide, or null when none fits. */
export function insideText(label: string | undefined, value: Q, row: number, w: number): string | null {
  const m = money(value) ?? '';
  const options = [label ? `${label} ${m}` : '', m];
  for (const o of options) if (o && textWidth(o, row) + INSIDE_PAD <= w) return o;
  // Digits alone: their widths are known well (the estimate is already on the safe side).
  const plain = m.replace('₹', '');
  if (plain && textWidth(plain, row) + PLAIN_PAD <= w) return plain;
  return null;
}

/**
 * Starts for values written under a bar, left to right: each covers the middle of its part
 * (3px each side at least), none overlaps another, and all stay between lo and hi. Null when
 * there is no such placing. (A value is written on the paper's colour, so the drop line,
 * drawn later, passes behind it.)
 */
export function placeCallouts(want: Array<{ c: number; w: number }>, lo0: number, hi0: number): number[] | null {
  const lo: number[] = [];
  const hi: number[] = [];
  for (const { c, w } of want) {
    lo.push(Math.max(lo0, c - w + 3));
    hi.push(Math.min(hi0 - w, c - 3));
  }
  const n = want.length;
  const s = want.map(({ c, w }, i) => Math.min(Math.max(c - w / 2, lo[i]), hi[i]));
  for (let i = 1; i < n; i++) s[i] = Math.max(s[i], s[i - 1] + want[i - 1].w + CALLOUT_GAP);
  if (n > 0) s[n - 1] = Math.min(s[n - 1], hi[n - 1]);
  for (let i = n - 2; i >= 0; i--) s[i] = Math.min(s[i], hi[i], s[i + 1] - want[i].w - CALLOUT_GAP);
  for (let i = 0; i < n; i++) if (s[i] < lo[i] - 1e-6 || s[i] > hi[i] + 1e-6) return null;
  for (let i = 1; i < n; i++) if (s[i] < s[i - 1] + want[i - 1].w + CALLOUT_GAP - 1e-6) return null;
  return s;
}

/** The layout of a scene in a box, at a moment. */
export function layoutFor(scene: LedgerScene, w: number, h: number, st: LayoutState): LedgerLayout {
  const problems: string[] = [];
  const side = w >= SIDE_FROM;
  const tall = h >= 380;
  const big = tall ? 24 : MIN_READ;
  const row = tall && !side ? 22 : MIN_READ;
  const rowH = row + (tall ? 8 : 6);
  const nameH = tall ? 30 : 24;
  const barH = tall ? 38 : 26;
  const between = tall ? 8 : 2;
  const scale = pxPer(scene, w);
  const x0 = PAD + 4;
  const sideW = side ? sideColumn(w) : 0;
  const right = side ? w - sideW - PAD * 2 : w - PAD;
  const noteY = st.hasNote ? PAD - 2 : null;
  const top = (st.hasNote ? PAD + 20 : PAD) + (tall ? 4 : 0);
  const short = scene.bars.find((b) => b.id === scene.gap.short);
  const long = scene.bars.find((b) => b.id === scene.gap.long);
  const cut = x0 + R.toNumber(short?.total ?? R.ZERO) * scale;
  const calloutH = calloutHeight(row);
  // The gap's brace and value, under the last bar: across, they do not depend on the rows.
  const s0 = cut;
  const s1 = x0 + R.toNumber(long?.total ?? R.ZERO) * scale;
  const gapW = textWidth(money(scene.gap.value) ?? '', big) + (scene.answer.kind === 'gap' ? RING_PAD * 2 : 0);
  const gapX = Math.max(x0, Math.min((s0 + s1) / 2 - gapW / 2, right - gapW));
  const gapL = Math.min(s0, gapX) - CALLOUT_GAP;
  const gapR = Math.max(s1, gapX + gapW) + CALLOUT_GAP;

  let y = top;
  const bars: BarRow[] = scene.bars.map((b, bi) => {
    const nameY = y;
    const barY = nameY + nameH;
    // Every part's value: inside it, or under it when the part is too thin.
    let at = x0;
    const pieces: PieceGeom[] = b.items.map((it) => {
      const pw = R.toNumber(it.value) * scale;
      const px = at;
      at += pw;
      let roomX = px;
      let roomW = pw;
      let inside = insideText(it.label, it.value, row, pw);
      // The drop line would run through the value: it goes on the side of the line with room for it.
      if (inside && crossesDrop(inside, row, px, pw, cut)) {
        const leftW = cut - DROP_CLEAR - px;
        const rightW = px + pw - (cut + DROP_CLEAR);
        if (rightW >= leftW) { roomX = cut + DROP_CLEAR; roomW = rightW; } else roomW = leftW;
        inside = insideText(it.label, it.value, row, roomW);
      }
      const text = inside ?? (money(it.value) as string);
      const labelW = textWidth(text, row);
      return { item: it.id, x: px, w: pw, text, inside: inside !== null, labelX: roomX + (roomW - labelW) / 2, labelW, roomX, roomW };
    });
    const under = pieces.filter((pc) => !pc.inside);
    let calloutY: number | null = null;
    let ownRow = false;
    if (under.length > 0) {
      calloutY = barY + barH;
      const starts = placeCallouts(under.map((pc) => ({ c: pc.x + pc.w / 2, w: pc.labelW })), x0, right);
      if (!starts) problems.push(`bar ${b.id}: the values of its thin parts do not fit under it at ${w}×${h}`);
      else under.forEach((pc, k) => { pc.labelX = starts[k]; });
      // Under the last bar, the values share the gap's row when they are clear of its brace and value.
      const clear = under.every((pc) => pc.labelX + pc.labelW <= gapL || pc.labelX >= gapR);
      ownRow = bi < scene.bars.length - 1 || !clear;
    }

    // Chips over the parts they count, after the bar's name; the total after them. A chip that
    // would not sit over its own part, or leaves no room for the total, is not drawn.
    const ringed = scene.answer.kind === 'total' && scene.answer.bar === b.id;
    const totalW = textWidth(money(b.total) ?? '', big) + (ringed ? RING_PAD * 2 : 0);
    const end = x0 + R.toNumber(b.total) * scale;
    const nameEnd = x0 + textWidth(b.name, QUIET) + 8;
    const totalAt = (after: number) => Math.max(after, Math.min(end - totalW, right - totalW));
    const chips: ChipGeom[] = [];
    let after = nameEnd;
    const mine = scene.chips
      .filter((c) => c.bar === b.id)
      .map((c) => ({ c, pc: pieces.find((pc) => pc.item === c.item) }))
      .filter((x): x is { c: (typeof scene.chips)[number]; pc: PieceGeom } => !!x.pc)
      .sort((p, q) => p.pc.x - q.pc.x);
    for (const { c, pc } of mine) {
      const cw = textWidth(c.text, row) + 14;
      const cx = Math.max(after, pc.x + 2);
      const mid = cx + cw / 2;
      const tx = totalAt(cx + cw + 8);
      if (mid < pc.x || mid > pc.x + pc.w || tx + totalW > right + 0.5) continue;
      chips.push({ chip: c.id, item: c.item, x: cx, w: cw });
      after = cx + cw + 8;
    }
    const totalX = totalAt(after);
    if (totalX + totalW > right + 0.5) problems.push(`bar ${b.id}: its name and total do not fit at ${w}×${h}`);
    if (end > right + 0.5) problems.push(`bar ${b.id} runs out of the box at ${w}×${h}`);
    y = barY + barH + (ownRow ? calloutH : 0) + between;
    return { bar: b.id, nameY, nameH, barY, barH, pieces, calloutY, ownRow, chips, totalX, totalW };
  });
  const last = bars[bars.length - 1];
  const braceY = last.barY + last.barH + (last.ownRow ? calloutH : 0) + 2;
  const braceH = big + (tall ? 16 : 10);
  if (gapX + gapW > right + 0.5) problems.push(`the gap's value does not fit at ${w}×${h}`);
  const pictureBottom = braceY + braceH;
  if (pictureBottom > h - PAD) problems.push(`the bars do not fit at ${w}×${h}`);

  const book: Box = side
    ? { x: w - sideW - PAD, y: PAD, w: sideW, h: h - PAD * 2 }
    : { x: PAD, y: pictureBottom + 4, w: w - PAD * 2, h: h - pictureBottom - 4 - PAD };

  const entries = new Map(scene.book.map((e) => [e.id, e]));
  const written = st.book.map((id) => entries.get(id)).filter((e): e is BookEntry => !!e);
  const rows: BookRow[] = [];
  const columns: LedgerLayout['columns'] = [];
  const titleH = QUIET + 6;

  // The per-cent panel: under the bars (side), or in the book's place (column).
  let panel: PanelGeom | null = null;
  if (scene.percent && st.percentStarted) {
    const box: Box = side ? { x: PAD, y: pictureBottom + 4, w: right - PAD, h: h - pictureBottom - 4 - PAD } : book;
    const stripH = tall ? 20 : 14;
    // The 1% route's ruler has its 0%, 50%, 100% written over it.
    const stripY = box.y + (scene.percent.route === 'onePercent' ? QUIET + 4 : tall ? 18 : 2);
    const copyY = stripY + stripH + 4;
    const cardY = copyY + stripH + (tall ? 10 : 4);
    const workY = cardY + rowH + 2;
    const base = scene.bars.find((b) => b.id === scene.percent?.base);
    const pctText = `${scene.answer.text}`;
    const pctX = Math.min(x0 + R.toNumber(scene.gap.value) * scale + 6, box.x + box.w - textWidth(pctText, row) - RING_PAD * 2);
    if (workY + rowH > box.y + box.h + 0.5) problems.push(`no room for the per-cent panel at ${w}×${h}`);
    if (base && x0 + R.toNumber(base.total) * scale > box.x + box.w + 0.5) problems.push(`the base bar's copy does not fit at ${w}×${h}`);
    if (scene.card && textWidth(scene.card, row) + 16 > box.w) problems.push(`the card does not fit at ${w}×${h}`);
    for (const e of written) {
      if (e.col !== 'work') continue;
      if (rowText(e, row, box.w) === null) problems.push(`work line "${e.text}" does not fit at ${w}×${h}`);
    }
    panel = { box, stripY, stripH, copyY, pctX, cardY, workY };
  }

  if (side) {
    // Every line in order, a column title over each bar's lines; the latest stay in view.
    let y = book.y;
    let lastCol: string | null = null;
    const laid: Array<BookRow | { title: string; y: number; col: 'out' | 'in' }> = [];
    for (const e of written) {
      if (e.col !== 'work' && e.col !== lastCol) {
        const bar = scene.bars.find((b) => b.side === e.col);
        laid.push({ title: bar?.name ?? '', y, col: e.col });
        y += titleH;
        lastCol = e.col;
      }
      const text = rowText(e, row, book.w - 12);
      if (text === null) { problems.push(`book line "${e.text}" does not fit at ${w}×${h}`); continue; }
      laid.push({ entry: e.id, text, px: row, x: book.x + 8, y, w: book.w - 12 });
      y += rowH;
    }
    const over = y - (book.y + book.h);
    const shift = over > 0 ? over : 0;
    for (const r of laid) {
      const ry = r.y - shift;
      if (ry < book.y - 0.5) continue;
      if ('entry' in r) rows.push({ ...r, y: ry });
      else columns.push({ col: r.col, x: book.x + 8, w: book.w - 12, y: ry, title: r.title });
    }
  } else if (!panel) {
    const half = Math.floor((book.w - 10) / 2);
    const cols: Array<{ col: 'out' | 'in'; x: number }> = [{ col: 'out', x: book.x }, { col: 'in', x: book.x + half + 10 }];
    const headed = tall;
    const workRow = written.some((e) => e.col === 'work');
    const top0 = book.y + (headed ? titleH : 0);
    const slots = Math.floor((book.y + book.h - top0 - (workRow ? rowH : 0)) / rowH);
    if (slots < 2) problems.push(`no room for book lines at ${w}×${h}`);
    let used = 0;
    for (const c of cols) {
      const bar = scene.bars.find((b) => b.side === c.col);
      if (headed) columns.push({ col: c.col, x: c.x, w: half, y: book.y, title: bar?.name ?? '' });
      const mine = written.filter((e) => e.col === c.col && (e.kind === 'item' || e.kind === 'total'));
      // Too many lines: the first items, then "others" with the sum of the rest, then the total.
      let shown: Array<{ id: string; text: string | null }> = mine.map((e) => ({ id: e.id, text: rowText(e, row, half) }));
      if (mine.length > slots) {
        const total = mine[mine.length - 1].kind === 'total' ? mine[mine.length - 1] : null;
        const items = total ? mine.slice(0, -1) : mine;
        const keep = Math.max(0, slots - 1 - (total ? 1 : 0));
        const rest = items.slice(keep);
        const sum = rest.reduce((acc, e) => (e.value ? R.add(acc, e.value) : acc), R.ZERO);
        // With room for no item at all, "others" would only repeat the total: the total alone
        // (each part's value is written on the bar).
        shown = keep === 0 && total
          ? [{ id: total.id, text: rowText(total, row, half) }]
          : [
            ...items.slice(0, keep).map((e) => ({ id: e.id, text: rowText(e, row, half) })),
            { id: `others-${c.col}`, text: `others ${money(sum)}` },
            ...(total ? [{ id: total.id, text: rowText(total, row, half) }] : []),
          ];
        if (rest.some((e) => !e.value)) problems.push(`book lines that fold into "others" have no amount at ${w}×${h}`);
      }
      shown.forEach((e, i) => {
        if (e.text === null || textWidth(e.text, row) > half) { problems.push(`book line ${e.id} does not fit at ${w}×${h}`); return; }
        rows.push({ entry: e.id, text: e.text, px: row, x: c.x, y: top0 + i * rowH, w: half });
      });
      used = Math.max(used, shown.length);
    }
    // Work lines (the gap, the per cent, the check) at the bottom: as many of the latest as fit.
    const works = written.filter((e) => e.col === 'work');
    const free = Math.max(1, Math.floor((book.y + book.h - top0 - used * rowH) / rowH));
    const showWorks = works.slice(Math.max(0, works.length - free));
    showWorks.forEach((work, i) => {
      const text = rowText(work, row, book.w - 24);
      if (text === null) problems.push(`work line "${work.text}" does not fit at ${w}×${h}`);
      else rows.push({ entry: work.id, text, px: row, x: book.x, y: book.y + book.h - (showWorks.length - i) * rowH, w: book.w });
    });
  }

  return { mode: side ? 'side' : 'column', w, h, scale, x0, right, noteY, bars, braceY, braceH, gapX, gapW, book, columns, rows, panel, big, row, rowH, problems };
}

/** A part's drawn width. */
export function partWidth(value: Q, scale: number): number {
  return R.toNumber(value) * scale;
}
