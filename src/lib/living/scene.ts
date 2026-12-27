/**
 * What every Living Maths board's scene has in common, whatever it draws (lines of
 * working, a bar model, a factor tree, a shape). The player, the beat plan and the
 * lesson route only use this; everything else about a scene belongs to its board.
 *
 * A scene is lines of frames. A frame is one move with one spoken phrase. "Lines"
 * need not be rows of text: a board decides what a line is (a row of working, a
 * stage of a bar model). The player walks the frames in order with a Cursor.
 *
 * Client-safe: no server imports.
 */

import type { StepAsk } from './types';

export interface Cursor {
  line: number;
  frame: number;
}

/** A child's turn, as the player asks it. A board may add fields (what a miss draws). */
export type BaseAsk = StepAsk;

export interface BaseFrame {
  /** One short spoken phrase. The move starts as it starts. */
  say: string;
  /** Stop before this frame and let the child choose. */
  ask?: BaseAsk;
}

export interface SceneBase {
  /** Which board draws it (src/lib/living/registry.ts). Absent: the equations board, 'flow'. */
  board?: string;
  id: string;
  title: string;
  lines: Array<{ frames: BaseFrame[] }>;
}

/** Every frame of a scene in order, for the player. */
export function cursorsOf(scene: SceneBase): Cursor[] {
  const out: Cursor[] = [];
  scene.lines.forEach((line, l) => line.frames.forEach((_, f) => out.push({ line: l, frame: f })));
  return out;
}

/** The frame at a cursor, or undefined before the first frame (frame −1). */
export function frameAt(scene: SceneBase, cursor: Cursor): BaseFrame | undefined {
  return scene.lines[cursor.line]?.frames[cursor.frame];
}

/** Before the first line is written. */
export const EMPTY_BOARD: Cursor = { line: 0, frame: -1 };
