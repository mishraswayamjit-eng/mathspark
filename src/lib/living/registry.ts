/**
 * The Living Maths boards, server side: which chapters each board serves, how it
 * turns a question's lesson into a Living lesson, and its truth rules.
 *
 * Adding a board is one line in BOARDS below (and one in
 * src/components/living/boardViews.tsx, which draws it). A board's `fromLesson`
 * must return a lesson only when its scene passes its own `problems` with none
 * found, and the scene agrees with the keyed answer or hands back to the lesson's
 * own ending (src/lib/living/lessonParts.ts).
 *
 * When several boards serve a chapter, they are tried in the order listed and the
 * first that makes a lesson wins. Nothing here calls a model, grades, or touches XP
 * or mastery. Pure: no React, no database (the caller passes the question in).
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { SceneBase } from './scene';
import type { LivingLesson } from './lessonParts';
import type { FlowScene } from './flow';
import { FLOW_NODES, livingFromLesson } from './fromLesson';
import { sceneProblems } from './sceneChecks';
import { ledgerLogic } from './ledger';
import { barLogic } from './bar';
import { journeyLogic } from './journey';
import { fractionsLogic } from './fractions';
import { factorLogic } from './factors/logic';
import { placeLogic } from './place';
import { geometryLogic } from './geometry';
import { squaresLogic } from './squares/logic';
import { exprLogic } from './expr/board';
import { sequenceLogic } from './sequence/logic';
import { ratioLogic } from './ratio';
import { ladderLogic } from './ladder';
import { countingLogic } from './counting/logic';

export interface BoardLogic<S extends SceneBase = SceneBase> {
  /** The board's name, as scenes carry it in `board` ('flow' when absent). */
  board: string;
  /** Chapters (topic-tree nodes) it serves. */
  nodes: ReadonlySet<string>;
  /**
   * The Living lesson for this question, or null when the board cannot teach it truthfully.
   * `node` is the question's chapter (always passed by livingLessonFor), for a board that
   * teaches a chapter differently (the expressions board's number line is for integers only).
   */
  fromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<S> | null;
  /** Everything untrue or broken about a scene; empty means it may be shown. */
  problems(scene: S): string[];
  /** A few questions that show the board off, for the developer gallery (/dev/living/boards). */
  samples: string[];
}

const flowLogic: BoardLogic<FlowScene> = {
  board: 'flow',
  nodes: FLOW_NODES,
  fromLesson: livingFromLesson,
  problems: sceneProblems,
  samples: ['EXT_G5_FP_2022_006', 'EXT_G5_FP_2017_020', 'EXT_G5_WS_B6_021', 'IPMTB_grade5_ch01_q044'],
};

/**
 * Every board, in the order they are tried. Add a board here. (Each board has its own
 * scene type; `problems` is a method, so a board for a narrower scene fits this list.)
 */
export const BOARDS: ReadonlyArray<BoardLogic> = [
  ledgerLogic,
  barLogic,
  journeyLogic,
  fractionsLogic,
  factorLogic,
  placeLogic,
  geometryLogic,
  squaresLogic,
  exprLogic,
  sequenceLogic,
  ratioLogic,
  ladderLogic,
  countingLogic,
  // Last: in chapters other than equations it serves only what no other board does.
  flowLogic,
];

/** Every chapter some board serves. */
export const LIVING_NODES: ReadonlySet<string> = new Set(BOARDS.flatMap((b) => Array.from(b.nodes)));

/** The logic for a scene's board. */
export function boardOf(scene: SceneBase): BoardLogic | undefined {
  const name = scene.board ?? 'flow';
  return BOARDS.find((b) => b.board === name);
}

/** The Living lesson for a question in this chapter, from the first board that can make one. */
export function livingLessonFor(
  node: string,
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson | null {
  for (const b of BOARDS) {
    if (!b.nodes.has(node)) continue;
    const lesson = b.fromLesson(questionId, beats, correctOptionText, node);
    if (!lesson) continue;
    // Every board checks its own scenes; this is the last word before a child sees one.
    if (b.problems(lesson.scene).length > 0) continue;
    return lesson;
  }
  return null;
}
