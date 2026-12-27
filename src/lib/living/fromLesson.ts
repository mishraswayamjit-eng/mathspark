/**
 * Living Maths for a question that already has an "Explain it to me" lesson.
 *
 * The lesson (written and checked offline) supplies the equation and the story
 * that leads to it; the generator works out the moves. The result is used only
 * when every one of these holds:
 *   - the question's chapter is one Living Maths covers (LIVING_NODES);
 *   - the lesson's first line of maths is an equation the generator can teach, and
 *     still needs solving;
 *   - the story before it is told in words (no figures the board would not draw);
 *   - the question's keyed answer is that equation's solution, and nothing else;
 *   - the scene passes every truth rule (sceneProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { FlowScene } from './flow';
import { buildLinearScene } from './build/linear';
import { sceneProblems } from './sceneChecks';

/** Chapters (topic-tree nodes) whose questions get Living Maths. */
export const LIVING_NODES: ReadonlySet<string> = new Set(['gr5_equations']);

/** On unless switched off with LIVING_MATHS=off. */
export function livingMathsOn(): boolean {
  return (process.env.LIVING_MATHS ?? '').trim().toLowerCase() !== 'off';
}

/** A beat of the story before the equation is written: words and, sometimes, a turn. */
export interface IntroBeat {
  say: string;
  ask?: TeachBeat['ask'];
}

export interface LivingLesson {
  scene: FlowScene;
  /** The lesson's opening beats, before the equation appears (word problems). */
  intro: IntroBeat[];
  /** Lines the lesson wrote while telling the story ("9 packets at ₹x each + ₹25 sweets = ₹133"). */
  story: string[];
}

/** Only maths characters: the line the lesson writes as the equation. */
const MATHS_ONLY = /^[0-9a-z+−\-().\s=]+$/;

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

export function livingFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson | null {
  // The first line of maths the lesson writes as an equation.
  let at = -1;
  let equation = '';
  for (let i = 0; i < beats.length && at < 0; i++) {
    for (const op of beats[i].board ?? []) {
      if (op.op !== 'write' || op.label) continue;
      if (op.text.includes('=') && MATHS_ONLY.test(op.text) && /[a-z]/.test(op.text)) {
        at = i;
        equation = op.text;
        break;
      }
    }
  }
  if (at < 0) return null;
  // The story before the equation is told in words only: the Living board does not draw the
  // lesson's figures, arcs or notes, so a caption that points at one would point at nothing.
  for (const b of beats.slice(0, at)) {
    if ((b.board ?? []).some((op) => op.op !== 'write')) return null;
  }

  const scene = buildLinearScene({ id: questionId, equation, firstSay: beats[at].say });
  if (!scene) return null;
  // There must be something to solve: not a lesson whose first equation is already the answer.
  if (scene.lines.filter((l) => l.kind !== 'check').length < 2) return null;

  // The keyed answer must be the solution, and only that.
  const values = numbersIn(correctOptionText);
  if (values.length !== 1 || Math.abs(values[0] - scene.check.value) > 1e-9) return null;

  if (sceneProblems(scene).length > 0) return null;

  const intro: IntroBeat[] = beats.slice(0, at).map((b) => (b.ask ? { say: b.say, ask: b.ask } : { say: b.say }));
  const story: string[] = [];
  for (const b of beats.slice(0, at)) {
    for (const op of b.board ?? []) if (op.op === 'write') story.push(op.text);
  }
  return { scene, intro, story };
}
