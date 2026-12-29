/**
 * The factor board on the lesson stage (the board sizing contract, at the top of
 * src/components/living/LivingScene.tsx): whether the board is on the stage, read from
 * its box. Shared by the tree board and the digit board.
 */

/** The box's least width for the stage layout: narrower, the board keeps its phone drawing. */
export const STAGE_FROM_W = 480;
/** The height the box gives every board in column mode (BoardBox's compact height). */
export const COLUMN_H = 288;

/** What the box says about the room it gives the board. */
export interface BoxRoom {
  /** --board-w and --board-h (px). */
  boardW: number;
  boardH: number;
  /** The box is enlarging the board as a whole (it does that only on the lesson stage). */
  scaled: boolean;
}

/** Read off the board's own element; outside a box, its own width and nothing else. */
export function boxRoomOf(el: HTMLElement): BoxRoom {
  const cs = getComputedStyle(el);
  const box = el.closest<HTMLElement>('[data-board-box]');
  return {
    boardW: parseFloat(cs.getPropertyValue('--board-w')) || el.clientWidth,
    boardH: parseFloat(cs.getPropertyValue('--board-h')) || 0,
    scaled: box?.dataset.boardFit === 'scale',
  };
}

/**
 * On the lesson stage? Column mode (the practice sheet, the dev gallery) always gives a
 * compact board 288px high and never enlarges it; the stage gives a tall board, a height
 * cut to the screen from 1180px, or (until the board opts in) enlarges it. Once on the
 * stage the board stays there while the box is as wide (`was`): a box that stops
 * enlarging a board that has opted in may then call it compact.
 */
export function onStage(room: BoxRoom, size: 'tall' | 'compact', was: boolean): boolean {
  if (room.boardW < STAGE_FROM_W) return false;
  if (room.scaled || size === 'tall' || (room.boardH > 0 && Math.round(room.boardH) !== COLUMN_H)) return true;
  return was;
}
