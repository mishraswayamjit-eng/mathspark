/**
 * Living Maths for a question that already has an "Explain it to me" lesson.
 *
 * The lesson (written and checked offline) supplies the equation and the story
 * that leads to it; the generator works out the moves. A Living lesson has three
 * parts:
 *   - intro: the lesson's own beats before the equation (the story, any figure),
 *     played as written;
 *   - the Living scene: the equation solved down the page and checked, and, when
 *     the question asks for something worked out from the unknown ("4x + 1 = ?"),
 *     that worked out too;
 *   - after: when the question asks for more than the scene works out, the
 *     lesson's own beats from where it reaches the unknown's value to the end.
 *
 * It is used only when every one of these holds:
 *   - the question's chapter is one Living Maths covers (LIVING_NODES);
 *   - one of the lesson's lines is an equation the generator can teach, and still
 *     needs solving, written before the lesson reaches its answer (an equation
 *     after the answer is a side note, as in "we never needed x");
 *   - the scene agrees with the answer: either the keyed answer is the scene's
 *     answer (the unknown, or what the finish works out), or the lesson itself
 *     writes "x = <the scene's answer>" and its own remaining beats (checked
 *     offline to end on the keyed answer) take it from there;
 *   - the scene passes every truth rule (sceneProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import type { FlowScene } from './flow';
import { buildLinearScene } from './build/linear';
import { sceneProblems } from './sceneChecks';

/** Chapters (topic-tree nodes) whose questions get Living Maths. */
export const LIVING_NODES: ReadonlySet<string> = new Set(['gr5_equations']);

/** On unless switched off with LIVING_MATHS=off. */
export function livingMathsOn(): boolean {
  return (process.env.LIVING_MATHS ?? '').trim().toLowerCase() !== 'off';
}

export interface LivingLesson {
  scene: FlowScene;
  /** The lesson's own beats before the equation (story, figures), played as written. */
  intro: TeachBeat[];
  /** Lines the lesson wrote while telling the story ("9 packets at ₹x each + ₹25 sweets = ₹133"). */
  story: string[];
  /** The lesson's own beats after it reaches the unknown's value, when the question asks for more. */
  after: TeachBeat[];
  /** The board the lesson drew while solving (which the scene replaces), so `after` finds what it points at. */
  solvedOps: BoardOp[];
}

/** Only maths characters: a line the lesson writes as an equation. */
const MATHS_ONLY = /^[0-9a-zA-Z+−\-().\s=]+$/;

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

/** "5 × c" → "5c", "S × 10" → "10S": a number times the letter, written the usual way. */
export function tidyEquation(text: string): string {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*×\s*([a-zA-Z])(?![a-zA-Z0-9])/g, '$1$2')
    .replace(/(^|[^a-zA-Z0-9.])([a-zA-Z])\s*×\s*(\d+(?:\.\d+)?)/g, '$1$3$2')
    .trim();
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

interface Written {
  beat: number;
  op: number;
  text: string;
}

function writesOf(beats: TeachBeat[]): Written[] {
  const out: Written[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op === 'write') out.push({ beat, op: i, text: op.text });
  }));
  return out;
}

/** What the question asks for, when the lesson writes it as maths: "4x + 1 = ?" → "4x + 1". */
function targetOf(writes: Written[]): string | undefined {
  for (const w of writes) {
    const m = /^(.+?)\s*=\s*\?$/.exec(tidyEquation(w.text));
    if (m && MATHS_ONLY.test(m[1]) && /[a-zA-Z]/.test(m[1])) return m[1].trim();
  }
  return undefined;
}

/** The first beat, from `from` on, where the lesson writes "x = value". -1 when it never does. */
function beatSolved(beats: TeachBeat[], from: number, letter: string, value: number): number {
  for (let i = from; i < beats.length; i++) {
    for (const op of beats[i].board ?? []) {
      if (op.op !== 'write') continue;
      const m = /^([a-zA-Z])=(-?\d+(?:\.\d+)?)$/.exec(op.text.replace(/\s+/g, '').replace(/−/g, '-'));
      if (m && m[1] === letter && close(Number(m[2]), value)) return i;
    }
  }
  return -1;
}

export function livingFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson | null {
  const writes = writesOf(beats);
  const target = targetOf(writes);
  const answers = numbersIn(correctOptionText);
  const keyedIs = (v: number) => answers.length === 1 && close(answers[0], v);
  // Where the lesson writes its answer. An equation after it is a side note ("we did
  // not need x at all, but here it is"): solving it with a flourish would teach the
  // opposite of the lesson, so it never becomes a Living scene.
  const answeredAt = beats.findIndex((b) => (b.board ?? []).some((op) => op.op === 'write' && op.tone === 'answer'));

  // Each line the lesson writes as an equation, in order, until one makes a Living scene.
  for (const w of writes) {
    if (answeredAt >= 0 && w.beat > answeredAt) break;
    const equation = tidyEquation(w.text);
    if (!equation.includes('=') || !MATHS_ONLY.test(equation) || !/[a-zA-Z]/.test(equation)) continue;
    const input = { id: questionId, equation, firstSay: beats[w.beat].say };
    const plain = buildLinearScene(input);
    // There must be something to solve: not a line that is already the answer.
    if (!plain || plain.lines.filter((l) => (l.kind ?? 'solve') === 'solve').length < 2) continue;
    const value = plain.check.value;

    let scene: FlowScene | null = null;
    let after: TeachBeat[] = [];
    let solvedOps: BoardOp[] = [];
    if (keyedIs(value)) {
      scene = plain;
    } else {
      const finished = target !== undefined ? buildLinearScene({ ...input, target }) : null;
      if (finished && finished.finish && keyedIs(finished.finish.value)) {
        scene = finished;
      } else {
        // The lesson takes it from the unknown's value to the keyed answer itself.
        const solvedAt = beatSolved(beats, w.beat, plain.check.variable, value);
        if (solvedAt < 0) continue;
        after = beats.slice(solvedAt + 1);
        const last = answers[answers.length - 1];
        if (after.length === 0 && !(last !== undefined && close(last, value))) continue;
        for (const b of beats.slice(w.beat, solvedAt + 1)) solvedOps.push(...(b.board ?? []));
        if (after.length === 0) solvedOps = [];
        scene = plain;
      }
    }
    if (sceneProblems(scene).length > 0) continue;

    const intro = beats.slice(0, w.beat);
    const story: string[] = [];
    for (const x of writes) {
      if (x.beat < w.beat || (x.beat === w.beat && x.op < w.op)) story.push(x.text);
    }
    return { scene, intro, story, after, solvedOps };
  }
  return null;
}
