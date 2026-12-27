/**
 * A Living Maths lesson as beats for the "Explain it to me" player
 * (src/components/teach/player/useLessonPlayer.ts), so a Living scene gets the
 * same voice timing, controls and child's turns as every other lesson.
 *
 * One beat per frame: the frame's sentence is said while its move plays. A
 * frame that stops for the child's turn becomes a turn at the end of the beat
 * before it, so the question is asked with the board as it stands, and the
 * move it asks about plays next. The story beats before the equation (word
 * problems) come first, with the board still empty.
 *
 * Used by the lesson route (to sign every line the voice will say) and by the
 * player (to play them), so both always agree. Client-safe: no server imports.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { allCursors, type Cursor, type FlowAsk, type FlowScene } from './flow';

export interface LivingLessonData {
  scene: FlowScene;
  intro: Array<{ say: string; ask?: TeachBeat['ask'] }>;
  story: string[];
}

export interface LivingPlan {
  beats: TeachBeat[];
  /** The board after each beat. Story beats show the board before the equation is written. */
  cursors: Cursor[];
  /** The Living turn asked at the end of each beat, for what a one-sided choice would do. */
  asks: Array<FlowAsk | undefined>;
}

/** Before the first line is written. */
export const EMPTY_BOARD: Cursor = { line: 0, frame: -1 };

export function livingPlan(lesson: LivingLessonData): LivingPlan {
  const beats: TeachBeat[] = [];
  const cursors: Cursor[] = [];
  const asks: Array<FlowAsk | undefined> = [];
  for (const b of lesson.intro) {
    beats.push(b.ask ? { say: b.say, ask: b.ask } : { say: b.say });
    cursors.push(EMPTY_BOARD);
    asks.push(undefined);
  }
  const all = allCursors(lesson.scene);
  all.forEach((c, i) => {
    const frame = lesson.scene.lines[c.line].frames[c.frame];
    const nextCursor = all[i + 1];
    const next = nextCursor ? lesson.scene.lines[nextCursor.line].frames[nextCursor.frame].ask : undefined;
    beats.push(next
      ? { say: frame.say + ' ' + next.prompt, ask: { kind: 'choose', choices: next.choices, answer: next.answer, ifNot: next.ifNot } }
      : { say: frame.say });
    cursors.push(c);
    asks.push(next);
  });
  return { beats, cursors, asks };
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
