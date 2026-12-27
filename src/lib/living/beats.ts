/**
 * A Living Maths lesson as beats for the "Explain it to me" player
 * (src/components/teach/player/useLessonPlayer.ts), so a Living scene gets the
 * same voice timing, controls and child's turns as every other lesson.
 *
 * Three parts, in order:
 *   - intro: the lesson's own beats before the equation, as written (they draw on
 *     the ordinary board);
 *   - scene: one beat per frame of the Living scene. A frame that stops for the
 *     child's turn becomes a turn at the end of the beat before it, so the question
 *     is asked with the board as it stands, and the move it asks about plays next;
 *   - after: the lesson's own beats from where it reaches the unknown's value, when
 *     the question asks for more than the scene works out (ordinary board again).
 *     The last scene beat carries the ordinary board's solving ops, never drawn
 *     while the scene plays, so the ordinary board is whole when `after` begins.
 *
 * Used by the lesson route (to sign every line the voice will say) and by the
 * player (to play them), so both always agree. Client-safe: no server imports.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { cursorsOf, EMPTY_BOARD, type BaseAsk, type Cursor, type SceneBase } from './scene';

export { EMPTY_BOARD };

/** A Living lesson as the route sends it: any board's scene with the lesson's own beats around it. */
export interface LivingLessonData<S extends SceneBase = SceneBase> {
  scene: S;
  intro: TeachBeat[];
  story: string[];
  after?: TeachBeat[];
  solvedOps?: BoardOp[];
}

export type LivingPart = 'intro' | 'scene' | 'after';

export interface LivingPlan {
  beats: TeachBeat[];
  /** Which part each beat belongs to. */
  parts: LivingPart[];
  /** The Living board after each beat (intro beats: before the equation; after beats: the end). */
  cursors: Cursor[];
  /** The Living turn asked at the end of each beat, so a board can draw what a choice that misses does. */
  asks: Array<BaseAsk | undefined>;
}

export function livingPlan(lesson: LivingLessonData): LivingPlan {
  const beats: TeachBeat[] = [];
  const parts: LivingPart[] = [];
  const cursors: Cursor[] = [];
  const asks: Array<BaseAsk | undefined> = [];
  for (const b of lesson.intro) {
    beats.push(b);
    parts.push('intro');
    cursors.push(EMPTY_BOARD);
    asks.push(undefined);
  }
  const all = cursorsOf(lesson.scene);
  const after = lesson.after ?? [];
  all.forEach((c, i) => {
    const frame = lesson.scene.lines[c.line].frames[c.frame];
    const nextCursor = all[i + 1];
    const next = nextCursor ? lesson.scene.lines[nextCursor.line].frames[nextCursor.frame].ask : undefined;
    const beat: TeachBeat = next
      ? { say: frame.say + ' ' + next.prompt, ask: { kind: 'choose', choices: next.choices, answer: next.answer, ifNot: next.ifNot } }
      : { say: frame.say };
    if (i === all.length - 1 && after.length > 0 && lesson.solvedOps && lesson.solvedOps.length > 0) beat.board = lesson.solvedOps;
    beats.push(beat);
    parts.push('scene');
    cursors.push(c);
    asks.push(next);
  });
  const end = all[all.length - 1] ?? EMPTY_BOARD;
  for (const b of after) {
    beats.push(b);
    parts.push('after');
    cursors.push(end);
    asks.push(undefined);
  }
  return { beats, parts, cursors, asks };
}

/** Every line the voice may say in this lesson. */
export function livingSpokenLines(plan: LivingPlan): string[] {
  const out: string[] = [];
  for (const b of plan.beats) {
    out.push(b.say);
    if (b.ask && b.ask.kind === 'choose') out.push(b.ask.ifNot);
  }
  return out;
}
