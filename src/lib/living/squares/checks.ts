/**
 * The truth rules for square and root scenes (design section 4), written apart from the
 * generator (build.ts): nothing here is imported from it. Returns a list of problems; an
 * empty list means the scene may be shown. The unit tests run this over every bank
 * question the board serves, and the registry runs it again before a child sees a scene.
 *
 *   Numbers (rules 1 to 15): every row of working is true, worked out here exactly;
 *   every square fact is exact; a split adds to the side and each strip's product is
 *   side × part, adding to the square; a round-up takes back exactly n × m (m from 1 to
 *   3); tiles only up to 12; a root is whole and its square is the number; fences are
 *   tens squares either side of the number; last-digit candidates are exactly the digits
 *   whose squares end that way; a walk is two squares next door; neighbours are next door
 *   and the target is the right one for the direction; the boundary square's other side
 *   has the wrong number of digits; a grown square's pieces add to the gap; the gap
 *   backwards is odd and (g − 1) ÷ 2 squared plus g is the next square; every option has
 *   one verdict and exactly one fits; a root equation's root is b − a and its check holds.
 *   Added Dec 2026: blocks of 10 by 10 only for a tens square from 20 to 90, (side ÷ 10)
 *   rows of them, counted only when all there (4b); a tens root is read off its blocks
 *   (6b); a digit puzzle's square uses exactly the digits given (10b); "N − ? = the
 *   greatest m-digit square" has an m-digit target with a longer square above it (10c);
 *   a last-two-digits knock-out only for a number ending in 5 but not 25 (13b); two
 *   squares draw exactly their two sides (15b); a number from a sum or difference of
 *   squares draws the squares the question gives (15c).
 *   Answer (16, 18): the answer is worked out again here from the question's own numbers
 *   and must be the scene's; it is ringed; every number comes from something really on
 *   the board, and a single copy is the same number as what it copies.
 *   Pictures (19 to 21): fence marks in order, the pin between its neighbours, a hop from
 *   the pin to a mark; strip widths keep their order; nothing is rounded.
 *   Shared: every token shown once, every note used, at most two turns, words only in
 *   what is said and none a child must never hear from us, and the scene ends on a tick.
 */

import { cursorsOf } from '../scene';
import { stripWidths, STRIP_MIN } from './layout';
import { applyFrame, emptyBoard, squareBoardAt, type SquareBoardState } from './state';
import { lineSource, type Picture, type SquareLine, type SquareNote, type SquareScene, type SquareToken } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
/** Spoken lines use words: no maths symbols. */
const SYMBOLS = /[×÷=+−*/<>≠✓√²]/;
const PHONE_SQUARE = 150;
const WHICH_MAX = 16;

export function squareProblems(scene: SquareScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

// ── Exact arithmetic, written here on purpose ───────────────────────────────

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

/** The whole square root by halving the range, or NaN when there is none. */
function rootOf(n: number): number {
  if (!whole(n)) return NaN;
  let lo = 0;
  let hi = Math.max(1, n);
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (mid * mid <= n) lo = mid; else hi = mid - 1;
  }
  return lo * lo === n ? lo : NaN;
}

/** The whole number whose square is at or below n. */
function floorRoot(n: number): number {
  let k = 0;
  while ((k + 1) * (k + 1) <= n) k++;
  return k;
}

/**
 * A row's truth: tokens read as a chain of sides joined by = or <, each side an
 * expression in +, −, ×, ÷ (exact only), ² and √ (exact only), brackets, whole numbers
 * and x (the root equation's unknown, worth `x`). Returns null for a row of words.
 */
function rowTruth(tokens: SquareToken[], x: number | undefined): boolean | null {
  const ts = tokens.map((t) => t.text);
  if (tokens.some((t) => t.role === 'label' && t.text !== 'x')) return null;
  if (!ts.includes('=') && !ts.includes('<')) return null;
  let i = 0;
  const peek = () => ts[i];
  const fail = () => { throw new Error('unreadable row: ' + ts.join(' ')); };
  const atom = (): number => {
    const t = ts[i++];
    if (t === undefined) fail();
    if (t === '(') {
      const v = expr();
      if (ts[i++] !== ')') fail();
      return v;
    }
    if (t === 'x') return x === undefined ? NaN : x;
    if (/^\d+$/.test(t)) return Number(t);
    return fail();
  };
  const factor = (): number => {
    if (peek() === '√') {
      i++;
      return rootOf(factor());
    }
    let v = atom();
    while (peek() === '²') {
      i++;
      v = v * v;
    }
    return v;
  };
  const term = (): number => {
    let v = factor();
    while (peek() === '×' || peek() === '÷') {
      const op = ts[i++];
      const w = factor();
      v = op === '×' ? v * w : w !== 0 && v % w === 0 ? v / w : NaN;
    }
    return v;
  };
  const expr = (): number => {
    let v = term();
    while (peek() === '+' || peek() === '−') {
      const op = ts[i++];
      const w = term();
      v = op === '+' ? v + w : v - w;
    }
    return v;
  };
  const sides: number[] = [expr()];
  const rel: string[] = [];
  while (i < ts.length) {
    const r = ts[i++];
    if (r !== '=' && r !== '<') fail();
    rel.push(r);
    sides.push(expr());
  }
  if (sides.some((v) => !Number.isFinite(v) || !Number.isInteger(v))) return false;
  return rel.every((r, k) => (r === '=' ? sides[k] === sides[k + 1] : sides[k] < sides[k + 1]));
}

/** The answer, worked out again from the question's own numbers. */
export function answerFor(scene: SquareScene): number {
  const g = scene.given;
  const num = (v: unknown) => (whole(v) ? v : NaN);
  switch (scene.goal) {
    case 'square': return num(g.n) * num(g.n);
    case 'root': return rootOf(num(g.N));
    case 'rootEquation': { const r = num(g.b) - num(g.a); return r >= 1 ? r * r : NaN; }
    case 'nearest': {
      const N = num(g.N);
      const k = floorRoot(N);
      if (k * k === N) return NaN;
      return g.add ? (k + 1) * (k + 1) - N : N - k * k;
    }
    case 'boundary': {
      const m = num(g.digits);
      if (g.greatest) { const k = floorRoot(10 ** m - 1); return k * k; }
      let k = floorRoot(10 ** (m - 1));
      if (k * k < 10 ** (m - 1)) k++;
      return k * k;
    }
    case 'grow': {
      if (scene.how === 'gap') {
        const G = num(g.g);
        if (G % 2 !== 1) return NaN;
        const h = (G - 1) / 2;
        return g.bigger ? (h + 1) * (h + 1) : h * h;
      }
      const n = num(g.n);
      const k = scene.how === 'rowColumn' ? 1 : scene.how === 'border' ? 2 : num(g.k);
      return (n + k) * (n + k) - n * n;
    }
    case 'which': {
      const opts = Array.isArray(g.options) ? g.options : [];
      const fit = opts.filter((o) => (g.not ? Number.isNaN(rootOf(o)) : !Number.isNaN(rootOf(o))));
      return fit.length === 1 ? fit[0] : NaN;
    }
    case 'twoSquares': {
      const a = num(g.n) * num(g.n);
      const b = num(g.m) * num(g.m);
      return g.minus ? Math.abs(a - b) : a + b;
    }
    case 'rootOfSum': return rootOf(squareFromSum(scene));
    default: return NaN;
  }
}

/** A number from its square: the square it must have, n² + m², m² − n² or k + n². */
export function squareFromSum(scene: SquareScene): number {
  const g = scene.given;
  const n = whole(g.n) ? g.n : NaN;
  if (g.m === undefined) return (whole(g.k) ? g.k : NaN) + n * n;
  const m = whole(g.m) ? g.m : NaN;
  return g.minus ? m * m - n * n : n * n + m * m;
}

/** Goals whose answer is a root found on the board (with N the number rooted). */
const ROOTED = new Set(['root', 'rootOfSum']);

const num = (t: SquareToken | undefined): number => (t && /^\d+$/.test(t.text) ? Number(t.text) : NaN);

/** The numbers a picture is about, and a key number a 'show' must be copied from. */
function pictureKey(scene: SquareScene, p: Picture): number | null {
  switch (p.kind) {
    case 'tiles':
    case 'strips': return p.side;
    // A tens root draws its blocks from the number (900); a tens square from its side.
    case 'blocks': return ROOTED.has(scene.goal) && p.unknown ? p.side * p.side : p.side;
    case 'fence': return p.pin;
    case 'grow':
      if (p.how === 'gap') return 2 * p.from + 1;
      return ROOTED.has(scene.goal) ? p.to * p.to : p.from;
    default: return null;
  }
}

const ALLOWED_CONSTANTS = new Set([1, 2, 4, 10, 100, 1000, 10000]);

function check(scene: SquareScene, bad: (msg: string) => void): void {
  if (scene.board !== 'squares') bad('not a squares scene');
  for (const [k, v] of Object.entries(scene.given)) {
    if (typeof v === 'number' && !whole(v)) bad(`the question's ${k} is not a whole number`);
  }
  const value = answerFor(scene);
  if (!whole(value)) { bad('no whole answer can be worked out from the question'); return; }
  if (scene.expect.value !== value) bad(`the answer is ${value}, not ${scene.expect.value}`);

  const pics = new Map(scene.pictures.map((p) => [p.id, p]));
  if (pics.size !== scene.pictures.length) bad('a picture id is used twice');
  const xValue = scene.goal === 'rootEquation' ? value : undefined;

  // ── Lines in order ──
  const kinds = scene.lines.map((l) => l.kind);
  const results = kinds.map((k, i) => (k === 'result' ? i : -1)).filter((i) => i >= 0);
  if (results.length !== 1) bad('there is not exactly one answer row');
  if (kinds[kinds.length - 1] !== 'check') bad('the scene does not end on a check');
  const resultLine = scene.lines[results[0]];
  if (resultLine) {
    if (!resultLine.frames.some((f) => f.ringRow)) bad('the answer is not ringed');
    if (!(resultLine.tokens ?? []).some((t) => num(t) === value)) bad(`the answer row does not show ${value}`);
    if (results[0] > kinds.lastIndexOf('check')) bad('the check comes before the answer');
  }
  if (scene.goal === 'which') {
    const frames = scene.lines.reduce((n, l) => n + l.frames.length, 0);
    if (frames > WHICH_MAX) bad(`a "which" scene of ${frames} frames is too long`);
  }

  // ── Walk the frames: what is on the board when ──
  const state: SquareBoardState = emptyBoard();
  const usedNotes = new Set<string>();
  const madeNotes = new Set<string>();
  let asks = 0;
  const tokenOf = (l: number, id: string) => scene.lines[l]?.tokens?.find((t) => t.id === id);

  const noteValue = (note: SquareNote): number => {
    const vs = note.from.map((s) => valueOf(s));
    if (vs.some((v) => !Number.isFinite(v))) return NaN;
    return vs.slice(1).reduce((a, v) => (note.op === '×' ? a * v : note.op === '+' ? a + v : note.op === '−' ? a - v : v !== 0 && a % v === 0 ? a / v : NaN), vs[0]);
  };

  /** The number a source stands for, if it is on the board now; NaN otherwise. */
  function valueOf(s: string): number {
    if (s.startsWith('g:')) {
      const v = scene.given[s.slice(2)];
      return whole(v) ? v : NaN;
    }
    if (s.startsWith('k:')) {
      const v = Number(s.slice(2));
      return ALLOWED_CONSTANTS.has(v) ? v : NaN;
    }
    if (s.startsWith('note:')) {
      const n = state.notes.get(s.slice(5));
      return n ? noteValue(n.note) : NaN;
    }
    const at = lineSource(s);
    if (at) return state.visible.get(at.line)?.has(at.id) ? num(tokenOf(at.line, at.id)) : NaN;
    const mm = /^m:([^.]+)\.([^.]+)\.(side|square)$/.exec(s);
    if (mm) {
      const p = pics.get(mm[1]);
      if (!p || p.kind !== 'fence' || !state.pics[p.id]?.marks.includes(mm[2])) return NaN;
      const mark = p.marks.find((k) => k.id === mm[2]);
      return mark ? (mm[3] === 'side' ? mark.side : mark.square) : NaN;
    }
    const pm = /^p:([^.]+)\.(.+)$/.exec(s);
    if (!pm) return NaN;
    const p = pics.get(pm[1]);
    const ps = state.pics[pm[1]];
    if (!p || !ps || !state.shown.includes(p.id)) return NaN;
    const f = pm[2];
    const label = (i: number) => (ps.labels[i] !== undefined ? Number(ps.labels[i]) : NaN);
    switch (p.kind) {
      case 'tiles': {
        if (f === 'side') return p.unknown && ps.side === undefined ? NaN : p.side;
        if (f === 'count') return ps.count !== undefined ? Number(ps.count) : NaN;
        if (f === 'total') return ps.total !== undefined ? Number(ps.total) : NaN;
        if (f === 'part0') return ps.cut && p.cutAfter ? p.cutAfter : NaN;
        if (f === 'part1') return ps.cut && p.cutAfter ? p.side - p.cutAfter : NaN;
        const lm = /^label(\d)$/.exec(f);
        return lm ? label(Number(lm[1])) : NaN;
      }
      case 'strips': {
        if (f === 'side') return p.unknown && ps.side === undefined ? NaN : p.side;
        if (f === 'total') return ps.total !== undefined ? Number(ps.total) : NaN;
        if (f === 'wide') return p.roundUp ? p.side + p.roundUp : NaN;
        if (f === 'whole') return ps.whole !== undefined ? Number(ps.whole) : NaN;
        if (f === 'extra') return ps.trimmed && p.roundUp ? p.roundUp : NaN;
        const pp = /^part(\d)$/.exec(f);
        if (pp) return ps.cut ? p.parts[Number(pp[1])] ?? NaN : NaN;
        const lm = /^label(\d)$/.exec(f);
        return lm ? label(Number(lm[1])) : NaN;
      }
      case 'blocks': {
        const d = p.side / 10;
        const filled = ps.fill >= d;
        if (f === 'side') return p.unknown && ps.side === undefined ? NaN : p.side;
        if (f === 'blocks') return filled ? d : NaN;
        if (f === 'unit') return filled ? 10 : NaN;
        if (f === 'block') return filled ? 100 : NaN;
        if (f === 'count') return ps.count !== undefined ? Number(ps.count) : NaN;
        if (f === 'total') return ps.total !== undefined ? Number(ps.total) : NaN;
        return NaN;
      }
      case 'fence':
        if (f === 'pin') return ps.pinned ? p.pin : NaN;
        if (f === 'hop') return ps.hop ? Number(ps.hop.label) : NaN;
        return NaN;
      case 'digits': {
        if (f === 'last') return ps.last ? p.lastDigit : NaN;
        const dm = /^row(\d)\.(digit|square)$/.exec(f);
        if (!dm || !ps.digits.includes(Number(dm[1]))) return NaN;
        const row = p.rows[Number(dm[1])];
        return row ? (dm[2] === 'digit' ? row.digit : row.square) : NaN;
      }
      case 'grow': {
        const has = (piece: string) => (ps.pieces as string[]).includes(piece);
        const gap = p.how === 'gap';
        if (f === 'side') return !gap || ps.split ? p.from : NaN;
        if (f === 'old') return gap ? NaN : p.from * p.from;
        if (f === 'new') return gap || has('corner') || has('border') || has('sides') ? p.to : NaN;
        if (f === 'row') return (gap && ps.split) || has('row') ? p.from : NaN;
        if (f === 'column') return (gap && ps.split) || has('column') ? p.from : NaN;
        if (f === 'corner') return gap || has('corner') ? 1 : NaN;
        if (f === 'arms') return gap && ps.lifted ? 2 * p.from : NaN;
        return NaN;
      }
      case 'options': {
        const om = /^(opt|last|two|root)(\d)$/.exec(f);
        if (!om) return NaN;
        const o = p.values[Number(om[2])];
        if (o === undefined) return NaN;
        if (om[1] === 'opt') return o;
        if (om[1] === 'last') return o % 10;
        if (om[1] === 'two') return o % 100;
        return rootOf(o);
      }
      default: return NaN;
    }
  }

  /** A source that is really on the board now. */
  const there = (s: string): boolean => Number.isFinite(valueOf(s));

  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.kind}${line.text ? ': ' + line.text : ''})`;
    if (line.frames.length === 0) bad(`${where}: no frames`);
    const ids = (line.tokens ?? []).map((t) => t.id);
    if (line.tokens) {
      if (line.text !== line.tokens.map((t) => t.text).join(' ')) bad(`${where}: text does not match its tokens`);
      if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
      for (const t of line.tokens) if (t.role === 'num' && !/^\d+$/.test(t.text)) bad(`${where}: ${t.text} is not a whole number`);
      state.visible.set(l, new Set());
      const truth = rowTruth(line.tokens, xValue);
      if (truth === false) bad(`${where}: not true`);
      if (truth === null && (line.kind === 'result' || line.kind === 'check')) bad(`${where}: an answer or check that is not a statement`);
    } else if (line.kind !== 'stage') bad(`${where}: a row with no tokens`);
    const shown: string[] = [];

    line.frames.forEach((frame, f) => {
      for (const said of [frame.say, frame.ask?.prompt, frame.ask?.ifNot, ...Object.values(frame.ask?.replies ?? {})]) {
        if (said === undefined) continue;
        if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
        if (SYMBOLS.test(said)) bad(`${where}: a symbol in a spoken line "${said}"`);
      }
      if (!frame.say.trim()) bad(`${where}: frame ${f} says nothing`);

      // Turns.
      if (frame.ask) {
        asks++;
        const ask = frame.ask;
        if (l === 0 && f === 0) bad(`${where}: a turn before anything is on the board`);
        if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
        if (new Set(ask.choices).size !== ask.choices.length || ask.choices.length < 2) bad(`${where}: the choices are not different`);
        for (const c of Object.keys({ ...ask.replies, ...ask.shows }).map(Number)) {
          if (c === ask.answer || c >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
        }
        for (const [c, miss] of Object.entries(ask.shows ?? {})) {
          if (miss.kind === 'ghostSquare') {
            if (miss.square !== miss.side * miss.side) bad(`${where}: the ghost square ${miss.side} × ${miss.side} is not ${miss.square}`);
            if (ask.choices[Number(c)] !== String(miss.side)) bad(`${where}: the ghost square is not the choice's`);
            if (rootOf(Number(scene.given.N)) === miss.side) bad(`${where}: the ghost square is the root itself`);
          } else if (!whole(miss.to) || Number.isNaN(rootOf(miss.to))) bad(`${where}: a wrong-way hop to ${miss.to}, not a square`);
        }
      }

      // Pictures: each move is checked against the board as the moves before it left it.
      for (const op of frame.stage ?? []) {
        const p = pics.get(op.picture);
        if (!p) { bad(`${where}: a move on ${op.picture}, which is not a picture`); continue; }
        if (op.op !== 'show' && !state.shown.includes(p.id)) bad(`${where}: ${op.op} on ${p.id} before it is shown`);
        if (op.op === 'show' && op.from) {
          for (const s of op.from) if (!there(s)) bad(`${where}: picture ${p.id} comes from nothing (${s})`);
          const key = pictureKey(scene, p);
          if (op.from.length === 1 && key !== null && valueOf(op.from[0]) !== key) bad(`${where}: picture ${p.id} is not drawn from ${op.from[0]}`);
          if (op.from.length === 1 && p.kind === 'digits' && valueOf(op.from[0]) % 10 !== p.lastDigit) bad(`${where}: the last-digit card is not for its number`);
        }
        if (op.op === 'count' && p.kind === 'blocks') {
          // Rule 4b: blocks of 10 by 10, (side ÷ 10) rows of (side ÷ 10), counted once they are all there.
          const d = p.side / 10;
          if (Number(op.text) !== d * d) bad(`${where}: the count ${op.text} is not the blocks'`);
          if ((state.pics[p.id]?.fill ?? 0) < d) bad(`${where}: the blocks are counted before they are all there`);
        } else if (op.op === 'count' && (p.kind !== 'tiles' || Number(op.text) !== p.side * p.side)) bad(`${where}: the count ${op.text} is not the tiles'`);
        if (op.op === 'fill' && p.kind === 'blocks') {
          if (op.rows < 1 || op.rows > p.side / 10) bad(`${where}: fills rows of blocks that are not there`);
        } else if (op.op === 'fill' && (p.kind !== 'tiles' || op.rows < 1 || op.rows > p.side)) bad(`${where}: fills rows that are not there`);
        if (op.op === 'cut' && !((p.kind === 'strips' && !p.roundUp) || (p.kind === 'tiles' && p.cutAfter))) bad(`${where}: cuts a picture with no split`);
        if (op.op === 'label') {
          const parts = p.kind === 'strips' ? p.parts : p.kind === 'tiles' && p.cutAfter ? [p.cutAfter, p.side - p.cutAfter] : [];
          const part = parts[op.part];
          if (part === undefined || p.kind === 'strips' && p.roundUp) bad(`${where}: a label on a strip that is not there`);
          else if (Number(op.text) !== (p as { side: number }).side * part) bad(`${where}: strip ${op.part} holds ${(p as { side: number }).side * part}, not ${op.text}`);
        }
        if (op.op === 'whole' && (p.kind !== 'strips' || !p.roundUp || Number(op.text) !== p.side * (p.side + p.roundUp))) bad(`${where}: the whole round-up rectangle is not ${op.text}`);
        if (op.op === 'trim' && (p.kind !== 'strips' || !p.roundUp)) bad(`${where}: trims a square that was not rounded up`);
        if (op.op === 'total') {
          const side = p.kind === 'tiles' || p.kind === 'strips' || p.kind === 'blocks' ? p.side : NaN;
          if (Number(op.text) !== side * side) bad(`${where}: the whole square is ${side * side}, not ${op.text}`);
          if (p.kind === 'strips' && p.roundUp && !(state.pics[p.id]?.trimmed || (frame.stage ?? []).some((o) => o.op === 'trim'))) bad(`${where}: a total before the extra columns go`);
        }
        if (op.op === 'side' && ((p.kind !== 'tiles' && p.kind !== 'strips' && p.kind !== 'blocks') || !p.unknown || Number(op.text) !== p.side)) bad(`${where}: names a side that is not ${op.text}`);
        if (op.op === 'hop') {
          if (p.kind !== 'fence') bad(`${where}: a hop off a fence`);
          else {
            const mark = p.marks.find((m) => m.id === op.to);
            if (!mark || !(state.pics[p.id]?.marks.includes(op.to))) bad(`${where}: the hop ends on nothing`);
            else if (Number(op.label) !== Math.abs(mark.square - p.pin) || Number(op.label) <= 0) bad(`${where}: the hop is ${Math.abs(mark.square - p.pin)}, not ${op.label}`);
            if (!state.pics[p.id]?.pinned) bad(`${where}: the hop does not start at the pin`);
          }
        }
        if (op.op === 'land' && !(state.pics[p.id]?.hop)) bad(`${where}: lands before a hop`);
        if (op.op === 'mark' && (p.kind !== 'fence' || !p.marks.some((m) => m.id === op.mark))) bad(`${where}: a mark that is not on the fence`);
        if (op.op === 'grow' && p.kind !== 'grow') bad(`${where}: grows a picture that is not a growing square`);
        if (op.op === 'grow' && p.kind === 'grow') {
          const fits = p.how === 'rowColumn' ? ['row', 'column', 'corner'] : p.how === 'border' ? ['border'] : p.how === 'twoSides' ? ['sides'] : [];
          if (!fits.includes(op.piece)) bad(`${where}: a ${op.piece} on a ${p.how} square`);
        }
        if ((op.op === 'lift' || op.op === 'split') && (p.kind !== 'grow' || p.how !== 'gap')) bad(`${where}: ${op.op} on a square that is not the gap backwards`);
        if (op.op === 'digit' && (p.kind !== 'digits' || !p.rows[op.row])) bad(`${where}: a last-digit row that is not on the card`);
        if (op.op === 'verdict' && (p.kind !== 'options' || p.values[op.option] === undefined)) bad(`${where}: a verdict for no option`);
        applyFrame(state, scene, l, { say: '', stage: [op] });
      }

      // Notes born now (before the tokens that use them).
      for (const note of frame.notes ?? []) {
        if (madeNotes.has(note.id)) bad(`${where}: note ${note.id} used twice`);
        madeNotes.add(note.id);
        if (!ids.includes(note.at)) bad(`${where}: note ${note.id} is not over a token of this line`);
      }
      // The notes land (the picture moves are already played, so a token may copy what lands now).
      applyFrame(state, scene, l, { say: '', notes: frame.notes });
      for (const note of frame.notes ?? []) {
        for (const s of note.from) if (!there(s) || s.startsWith('note:')) bad(`${where}: note ${note.id} comes from nothing (${s})`);
        const values = note.from.map((s) => valueOf(s));
        if (note.text !== values.join(` ${note.op} `)) bad(`${where}: note "${note.text}" is not what it is built from`);
        if (noteValue(note) !== num(tokenOf(l, note.at))) bad(`${where}: note "${note.text}" is not ${tokenOf(l, note.at)?.text}`);
      }

      for (const id of frame.show ?? []) {
        const t = tokenOf(l, id);
        if (!t) { bad(`${where}: shows ${id}, which is not on this line`); continue; }
        if (shown.includes(id)) bad(`${where}: ${t.text} is shown twice`);
        shown.push(id);
        const sources = frame.from?.[id] ?? [];
        if (t.role === 'num' && sources.length === 0) bad(`${where}: ${t.text} is written from nothing`);
        for (const s of sources) if (!there(s)) bad(`${where}: ${t.text} (${id}) comes from nothing (${s})`);
        if (t.role === 'num' && sources.length === 1 && Number.isFinite(valueOf(sources[0])) && valueOf(sources[0]) !== num(t)) bad(`${where}: ${t.text} is a copy of ${valueOf(sources[0])}`);
      }
      for (const k of Object.keys(frame.from ?? {})) if (!(frame.show ?? []).includes(k)) bad(`${where}: a source for ${k}, which is not shown now`);
      for (const sources of Object.values(frame.from ?? {})) {
        for (const s of sources) if (s.startsWith('note:')) { usedNotes.add(s.slice(5)); state.notes.delete(s.slice(5)); }
      }
      for (const id of frame.show ?? []) state.visible.get(l)?.add(id);
      if (frame.ringRow && line.kind !== 'result') bad(`${where}: rings a line that is not the answer`);
      if (frame.ringRow) state.ringRows.add(l);
      if (frame.tick && line.kind !== 'check') bad(`${where}: ticks a line that is not a check`);
      if (frame.tick) state.ticks.add(l);
      for (const s of frame.lift ?? []) {
        if (s.startsWith('pic:')) { if (!state.shown.includes(s.slice(4))) bad(`${where}: lights up ${s}, which is not there`); continue; }
        if (!there(s)) bad(`${where}: lights up ${s}, which is not there`);
      }
    });

    if (line.tokens) {
      const a = [...shown].sort();
      const b = [...ids].sort();
      if (a.length !== b.length || a.some((v, k) => v !== b[k])) bad(`${where}: not every token is shown exactly once`);
    }
    if (line.kind === 'check' && !line.frames.some((f) => f.tick)) bad(`${where}: not ticked`);
  });
  if (asks > 2) bad('more than two turns');
  for (const n of Array.from(madeNotes)) if (!usedNotes.has(n)) bad(`working note ${n} is never used`);

  // ── The pictures themselves ──
  for (const p of scene.pictures) pictureRules(scene, p, state, value, bad);
  goalRules(scene, value, bad);

  // The board can be worked out at every point.
  for (const c of cursorsOf(scene)) squareBoardAt(scene, c);
}

function pictureRules(scene: SquareScene, p: Picture, state: SquareBoardState, value: number, bad: (msg: string) => void): void {
  const where = `picture ${p.id} (${p.kind})`;
  if (!state.shown.includes(p.id)) bad(`${where}: never shown`);
  switch (p.kind) {
    case 'tiles':
      if (!whole(p.side) || p.side < 1 || p.side > 12) bad(`${where}: tiles only up to 12 on a side`);
      if (p.cutAfter !== undefined && (p.cutAfter !== 10 || p.side <= 10)) bad(`${where}: a cut that is not after column 10`);
      break;
    case 'strips': {
      if (!whole(p.side) || p.side < 2 || p.side > 999) bad(`${where}: a side we cannot draw`);
      if (p.side <= 12 && !p.unknown && !p.roundUp && p.parts.length < 2) bad(`${where}: a small square drawn with no tiles and no cut`);
      if (p.parts.some((x) => !whole(x) || x <= 0) || p.parts.reduce((a, b) => a + b, 0) !== p.side) bad(`${where}: the parts do not add up to the side`);
      if (p.parts.length > 3) bad(`${where}: more than three parts`);
      if (p.roundUp !== undefined) {
        if (!whole(p.roundUp) || p.roundUp < 1 || p.roundUp > 3 || p.parts.length !== 1) bad(`${where}: a round-up of more than 3`);
      } else if (p.parts.length < 2) bad(`${where}: a strip square with no cut`);
      // Rule 20: on a phone a wider part is never drawn narrower than a smaller one, and none is too thin.
      const parts = p.roundUp ? [p.side, p.roundUp] : p.parts;
      const ws = stripWidths(parts, PHONE_SQUARE);
      for (let i = 0; i < parts.length; i++) {
        if (ws[i] < STRIP_MIN - 1e-9) bad(`${where}: a strip thinner than ${STRIP_MIN}px`);
        for (let j = 0; j < parts.length; j++) if (parts[i] > parts[j] && ws[i] < ws[j]) bad(`${where}: a wider part drawn narrower`);
      }
      break;
    }
    case 'blocks':
      // Rule 4b: a tens square only, 20 to 90 on a side, in blocks of 10 by 10.
      if (!whole(p.side) || p.side % 10 !== 0 || p.side < 20 || p.side > 90) bad(`${where}: blocks of 10 only for a tens square from 20 to 90`);
      break;
    case 'fence': {
      for (const m of p.marks) if (m.square !== m.side * m.side) bad(`${where}: ${m.side} × ${m.side} is not ${m.square}`);
      const order = p.marks.filter((m) => m.role !== 'test').map((m) => m.square);
      const sorted = [...order].sort((a, b) => a - b);
      if (new Set(order).size !== order.length) bad(`${where}: two marks in one place`);
      const below = sorted.filter((s) => s < p.pin);
      const above = sorted.filter((s) => s > p.pin);
      if (below.length === 0 || above.length === 0) bad(`${where}: the pin does not sit between two marks`);
      if (sorted.includes(p.pin) && !p.marks.some((m) => m.role === 'test' && m.square === p.pin)) bad(`${where}: the pin sits on a mark`);
      const tests = p.marks.filter((m) => m.role === 'test');
      if (tests.some((m) => m.square !== p.pin)) bad(`${where}: a test that does not land on the pin`);
      break;
    }
    case 'digits': {
      const want = Array.from({ length: 10 }, (_, d) => d).filter((d) => (d * d) % 10 === p.lastDigit);
      if (p.rows.map((r) => r.digit).join() !== want.join()) bad(`${where}: the candidates are not every digit whose square ends in ${p.lastDigit}`);
      for (const r of p.rows) if (r.square !== r.digit * r.digit) bad(`${where}: ${r.digit} × ${r.digit} is not ${r.square}`);
      break;
    }
    case 'grow':
      if (!whole(p.from) || !whole(p.to) || p.to <= p.from || p.from < 1) bad(`${where}: the square does not grow`);
      if (p.tiles && p.to > 12) bad(`${where}: tiles only up to 12 on a side`);
      if (p.how === 'rowColumn' || p.how === 'gap') { if (p.to !== p.from + 1) bad(`${where}: a row and a column grow the side by 1`); }
      else if (p.how === 'border' && p.to !== p.from + 2) bad(`${where}: a border grows the side by 2`);
      break;
    case 'options': {
      const given = scene.given.options;
      if (!Array.isArray(given) || given.join() !== p.values.join()) bad(`${where}: not the question's options`);
      const v = state.pics[p.id]?.verdicts ?? {};
      p.values.forEach((o, i) => {
        const verdict = v[i];
        if (!verdict) { bad(`${where}: ${o} gets no verdict`); return; }
        const square = !Number.isNaN(rootOf(o));
        if (verdict === 'lands' && !square) bad(`${where}: ${o} is not a square`);
        if (verdict !== 'lands' && square) bad(`${where}: ${o} is a square`);
        if (verdict === 'lastDigit') {
          const e = o % 10;
          const oneZero = e === 0 && o % 100 !== 0;
          if (![2, 3, 7, 8].includes(e) && !oneZero) bad(`${where}: ${o}'s last digit does not settle it`);
        }
        // Rule 13b: (10a + 5) × (10a + 5) = 100 × a × (a + 1) + 25, so a square ending in 5 ends in 25.
        if (verdict === 'lastTwo' && !(o % 10 === 5 && o % 100 !== 25)) bad(`${where}: ${o}'s last two digits do not settle it`);
        if (verdict === 'gap') {
          const fence = scene.pictures.find((q) => q.kind === 'fence' && q.pin === o);
          if (!fence || fence.kind !== 'fence') bad(`${where}: ${o} is said to be in a gap with no squares around it`);
          else {
            const [lo, hi] = [...fence.marks].sort((a, b) => a.side - b.side);
            if (!lo || !hi || hi.side !== lo.side + 1 || !(lo.square < o && o < hi.square)) bad(`${where}: ${o} is not between squares next door`);
          }
        }
      });
      const fit = p.values.filter((_, i) => (scene.given.not ? v[i] !== 'lands' : v[i] === 'lands'));
      if (fit.length !== 1 || fit[0] !== value) bad(`${where}: not exactly one option fits, the keyed one`);
      break;
    }
    default: break;
  }
}

/** Rules that tie a goal's pictures to its numbers (5 to 15c). */
function goalRules(scene: SquareScene, value: number, bad: (msg: string) => void): void {
  const g = scene.given;
  const fences = scene.pictures.filter((p): p is Extract<Picture, { kind: 'fence' }> => p.kind === 'fence');
  const N = scene.goal === 'rootOfSum' ? squareFromSum(scene) : Number(g.N);
  // These two come first: the root rules below stop at the first missing fence.
  if (scene.goal === 'rootOfSum') {
    // Rule 15c: the squares the question gives are drawn, each with its own side.
    const sides = scene.pictures.filter((p) => p.kind === 'tiles' || p.kind === 'strips' || (p.kind === 'blocks' && !p.unknown)).map((p) => (p as { side: number }).side);
    const want = g.m === undefined ? [Number(g.n)] : [Number(g.n), Number(g.m)];
    if (want.some((x) => !sides.includes(x)) || (g.m !== undefined && g.k !== undefined)) bad('rule 15c: a square the question gives is not drawn');
  }
  if (scene.goal === 'twoSquares') {
    // Rule 15b: exactly two squares are drawn, one for each side in the question.
    const sides = scene.pictures.filter((p) => p.kind === 'tiles' || p.kind === 'strips' || p.kind === 'blocks').map((p) => (p as { side: number }).side).sort((a, b) => a - b);
    const want = [Number(g.n), Number(g.m)].sort((a, b) => a - b);
    if (sides.join() !== want.join() || want[0] === want[1]) bad('rule 15b: the two squares drawn are not the two sides');
  }
  if (ROOTED.has(scene.goal)) {
    const r = value;
    if (r * r !== N) bad(`rule 5: ${r} × ${r} is not ${N}`);
    const walk = scene.pictures.find((p) => p.kind === 'grow');
    const blocks = scene.pictures.find((p) => p.kind === 'blocks' && p.unknown);
    if (walk && walk.kind === 'grow') {
      if (walk.to !== r || walk.from !== r - 1 || !((r - 1) * (r - 1) < N)) bad('rule 8: the walk is not two squares next door');
    } else if (blocks && blocks.kind === 'blocks') {
      // Rule 6b: a tens root is read off its blocks of 100: the side is the root, a whole number of tens.
      if (blocks.side !== r || r % 10 !== 0 || blocks.side * blocks.side !== N) bad('rule 6b: the blocks are not the tens square of the number');
    } else {
      const F = fences[0];
      const fa = F?.marks.find((m) => m.id === 'fa');
      const fb = F?.marks.find((m) => m.id === 'fb');
      if (!F || !fa || !fb || F.pin !== N) { bad('rule 6: no fences around the number'); return; }
      if (fa.side % 10 !== 0 || fb.side !== fa.side + 10 || !(fa.square < N && N < fb.square) || !(fa.side < r && r < fb.side)) bad('rule 6: the fences are not the tens squares either side');
      const D = scene.pictures.find((p) => p.kind === 'digits');
      if (!D || D.kind !== 'digits' || D.lastDigit !== N % 10) bad('rule 7: no last-digit card for the number');
      else {
        const cands = D.rows.map((row) => fa.side + row.digit);
        if (!cands.includes(r)) bad('rule 7: the root is not a candidate');
        const row = scene.lines.find((l) => l.tokens?.some((t) => t.text === 'or' || t.text === 'try'));
        const shown = (row?.tokens ?? []).filter((t) => t.role === 'num').map((t) => Number(t.text));
        if (shown.join() !== cands.join()) bad('rule 7: the candidates row is not every candidate');
      }
    }
  }
  if (scene.goal === 'nearest' || scene.goal === 'boundary') {
    const F = fences[0];
    const t = F?.marks.find((m) => m.role === 'target');
    const o = F?.marks.find((m) => m.role === 'neighbour');
    if (!F || !t || !o) { bad('rule 9: no neighbours on the line'); return; }
    if (Math.abs(t.side - o.side) !== 1) bad('rule 9: the neighbours are not next door');
    if (scene.goal === 'nearest') {
      if (F.pin !== N) bad('rule 9: the pin is not the number');
      if (g.add ? !(o.square < N && N < t.square) : !(t.square < N && N < o.square)) bad('rule 9: the target is not the square the direction asks for');
      if (Math.abs(t.square - N) !== value || value <= 0) bad('rule 9: the gap is not the distance to the target');
      // Rule 10c: "N − ? = the greatest m-digit square": the target has m digits and the square above it more.
      if (g.digits !== undefined) {
        const m = Number(g.digits);
        if (g.add || String(t.square).length !== m || String(o.square).length <= m || o.side !== t.side + 1) bad(`rule 10c: ${t.square} is not the greatest square with ${m} digits`);
      }
    } else {
      const m = Number(g.digits);
      const digitsOf = (x: number) => String(x).length;
      if (digitsOf(t.square) !== m) bad(`rule 10: ${t.square} does not have ${m} digits`);
      if (digitsOf(o.square) === m) bad(`rule 10: ${o.square} also has ${m} digits`);
      if (t.square !== value) bad('rule 10: the target is not the answer');
      // Rule 10b: a digit puzzle: the square uses exactly the digits given.
      if (g.uses !== undefined) {
        const want = Array.isArray(g.uses) ? [...g.uses].sort((a, b) => a - b).join() : '';
        const have = String(t.square).split('').sort().join();
        if (want !== have) bad(`rule 10b: ${t.square} does not use the digits ${String(g.uses)}`);
      }
    }
  }
  if (scene.goal === 'grow') {
    const G = scene.pictures.find((p) => p.kind === 'grow');
    if (!G || G.kind !== 'grow' || G.how !== scene.how) { bad('rule 11: no growing square'); return; }
    if (scene.how === 'gap') {
      const gg = Number(g.g);
      if (gg % 2 !== 1 || (gg - 1) / 2 !== G.from || G.from * G.from + gg !== G.to * G.to) bad('rule 12: the gap backwards does not hold');
    } else {
      const n = Number(g.n);
      const k = scene.how === 'rowColumn' ? 1 : scene.how === 'border' ? 2 : Number(g.k);
      if (G.from !== n || G.to !== n + k) bad('rule 11: the new side is not the old side plus the growth');
      if (Number(g.S) !== n * n) bad('rule 11: the old square is not the side squared');
      const pieces = scene.how === 'rowColumn' ? n + n + 1 : scene.how === 'border' ? 4 * n + 4 : 2 * n * k + k * k;
      if (pieces !== (n + k) * (n + k) - n * n || pieces !== value) bad('rule 11: the new pieces do not add up to the gap');
    }
  }
  if (scene.goal === 'rootEquation') {
    const r = Number(g.b) - Number(g.a);
    const sq = scene.pictures.find((p) => p.kind === 'tiles' || p.kind === 'strips');
    if (r < 1 || !sq || (sq as { side: number }).side !== r) bad('rule 14: the square\'s side is not b − a');
    if (r * r !== value) bad('rule 14: x is not the root times itself');
  }
}

/** A short description of the scene for the tests and the gallery. */
export function sceneSummary(scene: SquareScene): string {
  return `${scene.goal}${scene.how ? ' (' + scene.how + ')' : ''}: ${scene.lines.filter((l: SquareLine) => l.text).map((l) => l.text).join(' | ')}`;
}
