/**
 * Living Maths, version 2: the working flows down the page.
 *
 * A scene is a list of lines, the way a teacher writes a solution. Each line
 * has a left side and a right side, shown in two zones with the equals sign
 * between them. Earlier lines stay on screen. A new line is built one small
 * move at a time, each move with its own spoken phrase:
 *   - parts that don't change come straight down from the line above;
 *   - a working note appears ("4 × 3x"), built from the terms it uses,
 *     then drops into its place in the new line as the answer ("12x");
 *   - "do the same to both sides" puts the same note into both zones at once;
 *   - terms that cancel are crossed out.
 * After the answer, check lines put the answer back into the first line and work
 * each side out to the same number.
 *
 * Every line is checked offline by src/lib/__tests__/livingFlow.test.ts.
 * Nothing here grades a child or touches XP or mastery.
 */

import type { Token, StepAsk } from './types';
import { cursorsOf, type Cursor } from './scene';

/** The colour a move is drawn in, so a viewer can follow which term did what. */
export type Ink = 'a' | 'b' | 'op';

/**
 * A note written while working.
 *   slot   the working for one new term, written just above where it will go on the new
 *          line ("4 × 3x" above the place 12x will take). It is used up when that term arrives.
 *   above  a small note above a term on the line above, saying what is done to it: "− 3x"
 *          above the 3x it cancels.
 *   under  a bar and a number under a whole side of the line above: divide by 7.
 */
export interface Note {
  id: string;
  text: string;
  place: 'slot' | 'above' | 'under';
  /** slot: the new term it becomes. above: the term it sits over. under: 'left' or 'right'. */
  at: string;
  /** What a slot note works out ("4 × (−5)"): checked equal to the term it becomes. */
  kind: 'value' | 'op';
  /**
   * What flies in to make this note: tokens on the line above (the 4 riding onto 3x), tokens
   * on an earlier line ('L<n>:<id>') or other notes ('note:<id>').
   */
  from?: string[];
  ink?: Ink;
}

export interface FlowAsk extends StepAsk {
  /** For a choice that doesn't work: the note it would add to one side only. The sides stop being equal. */
  lopsided?: Record<number, { side: 'left' | 'right'; text: string }>;
}

export interface Frame {
  /** One short spoken phrase. The move starts as it starts. */
  say: string;
  /** Tokens of the new line that appear now. */
  show?: string[];
  /**
   * Where a newly shown token comes from: tokens on the line above (their ids), tokens on an
   * earlier line ('L<n>:<id>', used when a check line copies the first line) or notes
   * ('note:<id>'). Without an entry, a token with the same id on the line above comes
   * straight down.
   */
  from?: Record<string, string[]>;
  notes?: Note[];
  /** Tokens on the line above (or notes, 'note:<id>') that are crossed out. */
  strike?: string[];
  /** Arcs drawn on the line above, from one token over others. */
  arcs?: { from: string; to: string[]; ink?: Ink }[];
  /** Tokens on the line above that light up while this phrase is said. */
  lift?: string[];
  liftInk?: Ink;
  /** Tokens on the new line that light up while this phrase is said. */
  focus?: string[];
  focusInk?: Ink;
  /** Ring the new line: the answer. The ring stays. */
  ring?: boolean;
  /** Tick the new line: the check worked out. The tick stays. */
  tick?: boolean;
  /** Stop before this frame and let the child choose. */
  ask?: FlowAsk;
}

export interface FlowLine {
  /**
   * solve (the default): a step of the solution, true at the answer and only there.
   * check: the first line with the answer put in for the variable, worked out until both
   * sides are the same number.
   * finish: what the question asks for once the answer is known ("4x + 1"), on the left,
   * worked out on the right with the answer put in, until it is one number.
   */
  kind?: 'solve' | 'check' | 'finish';
  /** The line written out. The tests check it matches the tokens. */
  text: string;
  tokens: Token[];
  frames: Frame[];
}

export interface FlowScene {
  /** The equations board (src/lib/living/registry.ts). Absent means 'flow' too. */
  board?: 'flow';
  id: string;
  title: string;
  check: { variable: string; value: number };
  /** When the question asks for more than the unknown: what it asks for, and what that comes to. */
  finish?: { expression: string; value: number };
  lines: FlowLine[];
}

/** A position in a scene: line `line`, after frame `frame` has played. Shared by every board. */
export type { Cursor } from './scene';

/** The left side, the equals sign and the right side of a line's tokens. */
export function splitSides(tokens: Token[]): { left: Token[]; eq: Token | undefined; right: Token[] } {
  const i = tokens.findIndex((t) => t.kind === 'equals');
  if (i < 0) return { left: tokens, eq: undefined, right: [] };
  return { left: tokens.slice(0, i), eq: tokens[i], right: tokens.slice(i + 1) };
}

/** A source on an earlier line: 'L<n>:<id>'. */
export function earlierSource(source: string): { line: number; id: string } | null {
  const m = /^L(\d+):(.+)$/.exec(source);
  return m ? { line: Number(m[1]), id: m[2] } : null;
}

/** Which line a note is drawn on: a slot note on the line being built, the others on the line above. */
export function noteLine(note: Note, line: number): number {
  return note.place === 'slot' ? line : line - 1;
}

export interface BoardState {
  current: number;
  /** For each line up to the current one, the tokens that are showing. */
  visible: Set<string>[];
  /** Notes on the board, by id, with the line each is drawn on. */
  notes: Map<string, { line: number; note: Note }>;
  /** Crossed out: `${line}:${tokenId}` or `note:${id}`. */
  strikes: Set<string>;
  arcs: { key: string; line: number; from: string; to: string[]; ink?: Ink }[];
  /** Lit while the current phrase is said. */
  lifts: Set<string>;
  liftInk: Ink;
  focus: Set<string>;
  focusInk: Ink;
  /** Lines ringed so far (the answer). */
  rings: Set<number>;
  /** Lines ticked so far (the check). */
  ticks: Set<number>;
}

/** The board after the frame at `cursor` has played. */
export function boardAt(scene: FlowScene, cursor: Cursor): BoardState {
  const state: BoardState = {
    current: cursor.line,
    visible: [],
    notes: new Map(),
    strikes: new Set(),
    arcs: [],
    lifts: new Set(),
    liftInk: 'a',
    focus: new Set(),
    focusInk: 'a',
    rings: new Set(),
    ticks: new Set(),
  };
  for (let l = 0; l <= cursor.line && l < scene.lines.length; l++) {
    const line = scene.lines[l];
    state.visible[l] = new Set();
    const last = l < cursor.line ? line.frames.length - 1 : Math.min(cursor.frame, line.frames.length - 1);
    for (let f = 0; f <= last; f++) {
      const frame = line.frames[f];
      for (const note of frame.notes ?? []) state.notes.set(note.id, { line: noteLine(note, l), note });
      for (const [, sources] of Object.entries(frame.from ?? {})) {
        for (const s of sources) {
          if (!s.startsWith('note:')) continue;
          const id = s.slice(5);
          // Working notes are used up by the term they become; notes about the line above stay.
          if (state.notes.get(id)?.note.place === 'slot') state.notes.delete(id);
        }
      }
      for (const id of frame.show ?? []) state.visible[l].add(id);
      for (const s of frame.strike ?? []) state.strikes.add(s.startsWith('note:') ? s : l - 1 + ':' + s);
      (frame.arcs ?? []).forEach((a, i) => state.arcs.push({ key: l + ':' + f + ':' + i, line: l - 1, ...a }));
      if (frame.ring) state.rings.add(l);
      if (frame.tick) state.ticks.add(l);
      const isNow = l === cursor.line && f === last;
      if (isNow) {
        state.lifts = new Set((frame.lift ?? []).map((id) => l - 1 + ':' + id));
        state.liftInk = frame.liftInk ?? 'a';
        state.focus = new Set(frame.focus ?? []);
        state.focusInk = frame.focusInk ?? 'a';
      }
    }
    if (l < cursor.line) state.visible[l] = new Set(line.tokens.map((t) => t.id));
  }
  return state;
}

/** Every frame of a scene in order, for the player. */
export function allCursors(scene: FlowScene): Cursor[] {
  return cursorsOf(scene);
}
