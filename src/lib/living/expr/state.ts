/**
 * The expressions board after a cursor: what is showing, the notes, crossings-out,
 * lit tokens, ring and tick. Client-safe: no server imports.
 *
 * The equations board's `boardAt` (../flow.ts) reads only each line's token ids and
 * frames, which an expression scene has in exactly the same shape, so it is reused
 * as it is. (Proposed shared change: widen `boardAt` to a structural SceneLike type so
 * this cast is not needed.)
 */

import { allCursors, boardAt, type BoardState, type FlowScene } from '../flow';
import type { Cursor } from '../scene';
import type { ExprScene } from './types';

export function exprBoardAt(scene: ExprScene, cursor: Cursor): BoardState {
  return boardAt(scene as unknown as FlowScene, cursor);
}

export function exprCursors(scene: ExprScene): Cursor[] {
  return allCursors(scene as unknown as FlowScene);
}
