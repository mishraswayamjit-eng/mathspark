/**
 * Helpers every board's lesson adapter shares: reading a lesson (written and checked
 * offline, src/data/teach/scripts.json) to find where its working starts, where it
 * reaches a value, and where it writes its answer; and cutting it into the parts a
 * Living lesson plays (src/lib/living/beats.ts):
 *
 *   intro  the lesson's own beats before the board's first move, played as written;
 *   scene  the Living board;
 *   after  the lesson's own beats from where it reaches what the scene worked out,
 *          when the question asks for more (played on the ordinary board, with the
 *          lesson's whole board under it, `solvedOps`).
 *
 * Nothing here grades, scores or saves. Client-safe: no server imports.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import type { SceneBase } from './scene';

/** A Living lesson: a board's scene with the lesson's own beats around it. */
export interface LivingLesson<S extends SceneBase = SceneBase> {
  scene: S;
  /** The lesson's own beats before the scene (story, figures), played as written. */
  intro: TeachBeat[];
  /** Lines the lesson wrote while telling the story, shown above the Living board. */
  story: string[];
  /** The lesson's own beats after it reaches what the scene worked out, when the question asks for more. */
  after: TeachBeat[];
  /** The board the lesson drew while working (which the scene replaces), so `after` finds what it points at. */
  solvedOps: BoardOp[];
}

/** The numbers in an answer choice: "₹12" → [12], "x = 12" → [12], "1,200" → [1200]. */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  const re = /([−-])?\d[\d,]*(\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const v = Number(m[0].replace(/[−]/g, '-').replace(/,/g, ''));
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

/** Equal to within rounding of the last decimal place. */
export function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** The keyed answer is exactly this one number. */
export function keyedIs(correctOptionText: string, value: number): boolean {
  const answers = numbersIn(correctOptionText);
  return answers.length === 1 && close(answers[0], value);
}

export interface Written {
  beat: number;
  op: number;
  text: string;
  label: boolean;
}

/** Every line the lesson writes, in order. */
export function writesOf(beats: TeachBeat[]): Written[] {
  const out: Written[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op === 'write') out.push({ beat, op: i, text: op.text, label: !!op.label });
  }));
  return out;
}

/**
 * The beat where the lesson writes its answer (tone 'answer'), or -1. Working that
 * comes after it is a side note ("we never needed x"), so a board should not start there.
 */
export function answeredAt(beats: TeachBeat[]): number {
  return beats.findIndex((b) => (b.board ?? []).some((op) => op.op === 'write' && op.tone === 'answer'));
}

/** The first beat, from `from` on, with a written line that passes `test`. -1 when there is none. */
export function beatWriting(beats: TeachBeat[], from: number, test: (text: string) => boolean): number {
  for (let i = Math.max(0, from); i < beats.length; i++) {
    if ((beats[i].board ?? []).some((op) => op.op === 'write' && test(op.text))) return i;
  }
  return -1;
}

/** The board ops of every beat from `from` to `to` (both included), in order. */
export function opsBetween(beats: TeachBeat[], from: number, to: number): BoardOp[] {
  const out: BoardOp[] = [];
  for (const b of beats.slice(from, to + 1)) out.push(...(b.board ?? []));
  return out;
}

/**
 * Cut a lesson around a scene.
 *   start: where the scene begins (the beat, and the op in it, of the line it starts from);
 *          the lesson's beats before it are the intro, and the lines written before it the story.
 *   reached: the beat where the lesson reaches what the scene worked out; when given, the
 *          lesson's beats after it are the ending (`after`), with the board drawn up to it.
 *          Leave it out when the scene ends on the keyed answer itself.
 */
export function assembleLesson<S extends SceneBase>(
  beats: TeachBeat[],
  scene: S,
  start: { beat: number; op: number },
  reached?: number,
): LivingLesson<S> {
  const intro = beats.slice(0, start.beat);
  const story: string[] = [];
  for (const w of writesOf(beats)) {
    if (w.beat < start.beat || (w.beat === start.beat && w.op < start.op)) story.push(w.text);
  }
  if (reached === undefined || reached < 0) return { scene, intro, story, after: [], solvedOps: [] };
  const after = beats.slice(reached + 1);
  return { scene, intro, story, after, solvedOps: after.length > 0 ? opsBetween(beats, start.beat, reached) : [] };
}
