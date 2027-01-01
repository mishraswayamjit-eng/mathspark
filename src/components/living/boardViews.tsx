'use client';

/**
 * The Living Maths boards, client side: which component draws each board's scenes.
 * The server side (generators, truth rules, chapters) is src/lib/living/registry.ts.
 *
 * Adding a board is one line in BOARD_VIEWS. A heavy board can load on demand:
 *   bar: boardView(dynamic(() => import('./BarBoard'), { ssr: false })),
 *
 * Every board gets the same props (LivingBoardProps): the scene, where the lesson
 * has got to, whether to play the move or just show it, reduced motion, and, after
 * a child's choice that misses, what to draw for it.
 */

import type { ComponentType } from 'react';
import dynamic from 'next/dynamic';
import FlowBoard, { type Lopsided } from './FlowBoard';
import { splitSides, type FlowAsk, type FlowScene } from '@/lib/living/flow';
import type { BaseAsk, Cursor, SceneBase } from '@/lib/living/scene';

export interface LivingBoardProps<S extends SceneBase = SceneBase> {
  scene: S;
  /** The board after this move. Frame −1: before the scene's first move. */
  cursor: Cursor;
  /** Changes with every beat, so a board can tell a new move from a re-render. */
  cursorKey: number;
  /** Play the move (true) or show it already done (false: back a step, after a pause). */
  animate: boolean;
  reducedMotion: boolean;
  /**
   * After a child's choice that misses: the turn, the choice, and the move it asked
   * about (the next cursor). The board may draw what that choice would do (the
   * equations board turns "=" into "≠"). Null otherwise.
   */
  miss: { ask: BaseAsk; choice: number; next: Cursor; key: number } | null;
  size?: 'tall' | 'compact';
}

/** A board component for a narrower scene, as the registry holds it (the registry keeps names and scenes matched). */
export function boardView<S extends SceneBase>(c: ComponentType<LivingBoardProps<S>>): ComponentType<LivingBoardProps> {
  return c as unknown as ComponentType<LivingBoardProps>;
}

/** The equations board. A one-sided choice puts its note on one side only, and "=" turns into "≠". */
function FlowView({ scene, cursor, cursorKey, animate, reducedMotion, miss, size }: LivingBoardProps<FlowScene>) {
  return (
    <FlowBoard
      scene={scene}
      cursor={cursor}
      cursorKey={cursorKey}
      animate={animate}
      reducedMotion={reducedMotion}
      lopsided={lopsidedOf(scene, miss)}
      size={size}
    />
  );
}

function lopsidedOf(scene: FlowScene, miss: LivingBoardProps['miss']): Lopsided | null {
  if (!miss) return null;
  const one = (miss.ask as FlowAsk).lopsided?.[miss.choice];
  if (!one || miss.next.line < 1) return null;
  const onLine = miss.next.line - 1;
  const first = splitSides(scene.lines[onLine].tokens)[one.side][0];
  return first ? { line: onLine, at: first.id, text: one.text, key: miss.key } : null;
}

/** Every board's component, by the board's name. Add a board here. */
export const BOARD_VIEWS: Readonly<Record<string, ComponentType<LivingBoardProps>>> = {
  flow: boardView(FlowView),
  geometry: boardView(dynamic(() => import('./geometry/GeometryBoard'), { ssr: false })),
  ledger: boardView(dynamic(() => import('./ledger/LedgerBoard'), { ssr: false })),
  bar: boardView(dynamic(() => import('./bar/BarBoard'), { ssr: false })),
  journey: boardView(dynamic(() => import('./journey/JourneyBoard'), { ssr: false })),
  fractions: boardView(dynamic(() => import('./fractions/FractionsBoard'), { ssr: false })),
  factors: boardView(dynamic(() => import('./factors/FactorBoard'), { ssr: false })),
  place: boardView(dynamic(() => import('./place/PlaceBoard'), { ssr: false })),
  squares: boardView(dynamic(() => import('./squares/SquareBoard'), { ssr: false })),
  expr: boardView(dynamic(() => import('./expr/ExprBoard'), { ssr: false })),
  sequence: boardView(dynamic(() => import('./sequence/SequenceBoard'), { ssr: false })),
  ratio: boardView(dynamic(() => import('./ratio/RatioBoard'), { ssr: false })),
  ladder: boardView(dynamic(() => import('./ladder/LadderBoard'), { ssr: false })),
  counting: boardView(dynamic(() => import('./counting/CountingBoard'), { ssr: false })),
  time: boardView(dynamic(() => import('./time/TimeBoard'), { ssr: false })),
};

/** The component for a scene's board, or null when this build does not know the board. */
export function viewFor(scene: SceneBase): ComponentType<LivingBoardProps> | null {
  return BOARD_VIEWS[scene.board ?? 'flow'] ?? null;
}
