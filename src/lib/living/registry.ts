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
 * or mastery. No React, no database (the caller passes the question in).
 *
 * Grades: a question is served only while its grade is open (LIVING_MATHS and
 * LIVING_GRADES, read by `livingGrades()`; a caller may pass the grades instead).
 * Grade 5 chapters are the boards' own. A Grade 4 topic borrows the boards of the
 * Grade 5 chapter(s) in ./borrowed.ts: that changes only which boards are tried,
 * never a truth check or the keyed-answer match. A Grade 4 scene must also pass the
 * Grade 4 gate (./g4Gate.ts: Grade 4 words, no numbers below zero, enough working
 * before a hand-back, not just a last sum), which only ever takes scenes away.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { SceneBase } from './scene';
import type { LivingLesson } from './lessonParts';
import type { FlowScene } from './flow';
import { FLOW_NODES, livingFromLesson, livingGrades } from './fromLesson';
import { gradeOfNode, livingOpenTo } from './grades';
import { borrowedChapters } from './borrowed';
import { sceneProblems } from './sceneChecks';
import { g4GateProblems } from './g4Gate';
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
import { timeLogic } from './time';

/**
 * Asked by a board that can teach a lesson in more than one way: would the registry show this one?
 * Passed only for a Grade 4 question (the board's own truth checks and the Grade 4 gate,
 * ./g4Gate.ts), so a board whose first way is refused there can offer its next way instead of
 * none. Grade 5 is never asked (the argument is left out), so every Grade 5 scene stays exactly
 * as it was. It only ever takes lessons away: the registry still checks whatever comes back.
 */
export type LessonAccept<S extends SceneBase = SceneBase> = (lesson: LivingLesson<S>) => boolean;

export interface BoardLogic<S extends SceneBase = SceneBase> {
  /** The board's name, as scenes carry it in `board` ('flow' when absent). */
  board: string;
  /** Chapters (topic-tree nodes) it serves. */
  nodes: ReadonlySet<string>;
  /**
   * The Living lesson for this question, or null when the board cannot teach it truthfully.
   * `node` is the question's chapter (always passed by livingLessonFor), for a board that
   * teaches a chapter differently (the expressions board's number line is for integers only).
   * `accept`, when given (Grade 4 only), says whether the registry would show a lesson: a board
   * with several ways may pass over one it refuses and try its next (see LessonAccept).
   */
  fromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string, accept?: LessonAccept<S>): LivingLesson<S> | null;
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
  timeLogic,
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

/**
 * The chapters whose boards are tried for a question in `node`, in order, with these grades
 * open: the node itself when a board serves it (Grade 5), else the Grade 5 chapters it borrows
 * (./borrowed.ts, Grade 4), and nothing when the node's grade is not open.
 */
export function boardChaptersFor(node: string, grades: readonly number[] = livingGrades()): readonly string[] {
  if (!livingOpenTo(gradeOfNode(node), grades)) return [];
  if (LIVING_NODES.has(node)) return [node];
  return borrowedChapters(node);
}

/** True when some board may teach a question in this chapter with these grades open. */
export function livingServesNode(node: string, grades: readonly number[] = livingGrades()): boolean {
  return boardChaptersFor(node, grades).length > 0;
}

/**
 * The Living lesson in one chapter, from the first of its boards that can make one. With
 * `grade4`, a board's lesson must also pass the Grade 4 gate (./g4Gate.ts), else the chapter's
 * next board is tried; the board is told so (LessonAccept) and may offer another way first.
 */
export function livingLessonInChapter(
  chapter: string,
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  opts: { grade4?: boolean } = {},
): LivingLesson | null {
  for (const b of BOARDS) {
    if (!b.nodes.has(chapter)) continue;
    // Grade 4 only: the board may pass over a way of teaching that would be refused below.
    const accept: LessonAccept | undefined = opts.grade4
      ? (l) => b.problems(l.scene).length === 0 && g4GateProblems(l, beats).length === 0
      : undefined;
    const lesson = accept
      ? b.fromLesson(questionId, beats, correctOptionText, chapter, accept)
      : b.fromLesson(questionId, beats, correctOptionText, chapter);
    if (!lesson) continue;
    // Every board checks its own scenes; this is the last word before a child sees one.
    if (b.problems(lesson.scene).length > 0) continue;
    if (opts.grade4 && g4GateProblems(lesson, beats).length > 0) continue;
    return lesson;
  }
  return null;
}

/**
 * The Living lesson for a question in this chapter and the chapter whose boards made it
 * (the node itself, or the Grade 5 chapter a Grade 4 topic borrowed), or null.
 * `grades` defaults to the switches (LIVING_MATHS, LIVING_GRADES).
 */
export function livingLessonWithChapter(
  node: string,
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  grades: readonly number[] = livingGrades(),
): { lesson: LivingLesson; chapter: string } | null {
  const grade4 = gradeOfNode(node) === 4;
  for (const chapter of boardChaptersFor(node, grades)) {
    const lesson = livingLessonInChapter(chapter, questionId, beats, correctOptionText, { grade4 });
    if (lesson) return { lesson, chapter };
  }
  return null;
}

/** The Living lesson for a question in this chapter, from the first board that can make one. */
export function livingLessonFor(
  node: string,
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
  grades: readonly number[] = livingGrades(),
): LivingLesson | null {
  const found = livingLessonWithChapter(node, questionId, beats, correctOptionText, grades);
  return found ? found.lesson : null;
}
