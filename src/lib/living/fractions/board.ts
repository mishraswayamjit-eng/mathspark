/**
 * The fractions board's pure helpers: what a picture is worth, how a written line
 * reads, and what the board shows at a cursor. Shared by the generator, the truth
 * checks and the view. Client-safe: no server imports.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { Cursor } from '../scene';
import type { TapeBar, TapeTone } from '../tape/layout';
import type { BarPicture, FracLine, FractionsScene, Picture, PieceInk, Run, SymToken } from './types';

/** A token as written: "3/4", "27", "+", "of". */
export function tokenText(t: SymToken): string {
  if (t.kind === 'frac') return t.n + '/' + t.d;
  if (t.kind === 'num') return String(t.v);
  if (t.kind === 'mixed') return t.w + ' ' + t.n + '/' + t.d;
  if (t.kind === 'name') return t.name;
  return t.op;
}

/** A line of tokens as written: "3/4 of 36 = 27". */
export function tokensText(tokens: SymToken[]): string {
  return tokens.map(tokenText).join(' ');
}

/** A token's value, exactly (operators have none; a name has the value the question gives it, in `names`). */
export function tokenValue(t: SymToken, names?: Record<string, Q>): Q | null {
  if (t.kind === 'frac') return t.d > 0 ? R.q(t.n, t.d) : null;
  if (t.kind === 'num') return R.q(t.v);
  if (t.kind === 'mixed') return t.d > 0 ? R.add(R.q(t.w), R.q(t.n, t.d)) : null;
  if (t.kind === 'name') return names?.[t.name] ?? null;
  return null;
}

/** Sum of the pieces in runs of these inks. */
export function runCount(runs: Run[], inks: PieceInk[]): number {
  return runs.filter((r) => inks.includes(r.ink)).reduce((s, r) => s + r.count, 0);
}

/** Every shaded piece of a bar (or group of counters), in order, with its run. */
export function pieceRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) for (let i = 0; i < r.count; i++) out.push(r);
  return out;
}

/**
 * What a picture is worth, exactly: a bar, its shaded pieces that are not taken away
 * over its pieces per whole; counters, what the row's symbol counts.
 */
export function pictureValue(p: Picture): Q {
  if (p.kind === 'bar') return R.q(runCount(p.runs, ['a', 'b']), p.parts);
  const per = p.total / p.groups;
  switch (p.counts) {
    case 'all':
      return R.q(p.total);
    case 'group':
      return R.q(per);
    case 'taken':
      return R.q(runCount(p.runs, ['taken']) * per);
    case 'shaded':
      return R.q(runCount(p.runs, ['a', 'b']) * per);
    case 'a':
      return R.q(runCount(p.runs, ['a']) * per);
    case 'b':
      return R.q(runCount(p.runs, ['b']) * per);
  }
}

/** How far a bar's shading reaches, in wholes (taken pieces included: they are still there). */
export function barReach(p: BarPicture): Q {
  return R.q(runCount(p.runs, ['a', 'b', 'taken']), p.parts);
}

/**
 * A picture as the shared tape draws it (src/lib/living/tape/layout.ts): one tape per
 * whole, each a whole of 1 cut into equal parts. Bars: one part per piece. Counters:
 * one part per group, holding its counters (or its number, for a big set, or "?" while
 * a whole found from a part is not worked out yet).
 */
export function tapeBarsOf(p: Picture, id: string): TapeBar[] {
  if (p.kind === 'bar') {
    const inks = pieceRuns(p.runs);
    return Array.from({ length: p.wholes }, (_, w) => ({
      id: `${id}w${w}`,
      parts: Array.from({ length: p.parts }, (_, i) => {
        const r = inks[w * p.parts + i];
        return { id: `${id}w${w}p${i}`, units: R.q(1, p.parts), tone: (r ? r.ink : 'plain') as TapeTone };
      }),
    }));
  }
  const per = p.total / p.groups;
  const inks = pieceRuns(p.runs);
  return [{
    id: `${id}w0`,
    parts: Array.from({ length: p.groups }, (_, i) => {
      const r = inks[i];
      return {
        id: `${id}w0p${i}`,
        units: R.q(1, p.groups),
        tone: (r ? r.ink : 'plain') as TapeTone,
        ...(p.show === 'counters' ? { counters: per } : { label: p.hide ? '?' : String(per) }),
      };
    }),
  }];
}

/** The picture a line has after frame `frame` (or before its first picture: null). */
export function pictureAt(line: FracLine, frame: number): Picture | null {
  let pic: Picture | null = null;
  for (let f = 0; f <= frame && f < line.frames.length; f++) {
    const p = line.frames[f].picture;
    if (p) pic = p;
  }
  return pic;
}

/** A line's finished picture. */
export function finalPicture(line: FracLine): Picture | null {
  return pictureAt(line, line.frames.length - 1);
}

export interface FracLineState {
  /** Reached: the row has its place on the board and is drawn. */
  reached: boolean;
  picture: Picture | null;
  symShown: boolean;
  noteShown: boolean;
  ringed: boolean;
  ticked: boolean;
}

export interface FracBoardState {
  current: number;
  lines: FracLineState[];
  /** Plumb lines drawn so far. */
  lineUps: Array<{ rows: [number, number]; claim: 'same' | 'greater'; line: number }>;
  /** Runs lit while the current phrase is said: `${line}:${run}`. */
  glow: Set<string>;
}

/** The board after the frame at `cursor` has played (frame −1: before the line's first move). */
export function fracBoardAt(scene: FractionsScene, cursor: Cursor): FracBoardState {
  const state: FracBoardState = { current: cursor.line, lines: [], lineUps: [], glow: new Set() };
  scene.lines.forEach((line, l) => {
    const s: FracLineState = { reached: false, picture: null, symShown: false, noteShown: false, ringed: false, ticked: false };
    state.lines.push(s);
    if (l > cursor.line) return;
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    s.reached = last >= 0;
    for (let f = 0; f <= last; f++) {
      const fr = line.frames[f];
      if (fr.picture) s.picture = fr.picture;
      if (fr.showSym) s.symShown = true;
      if (fr.showNote) s.noteShown = true;
      if (fr.ring) s.ringed = true;
      if (fr.tick) s.ticked = true;
      if (fr.lineUp) state.lineUps.push({ ...fr.lineUp, line: l });
      if (l === cursor.line && f === last) state.glow = new Set((fr.glow ?? []).map(([gl, run]) => gl + ':' + run));
    }
  });
  return state;
}
