/**
 * The Grade 4 gate (Release 4.1): extra rules a Living scene must pass before a Grade 4 child
 * sees it. Grade 4 topics borrow the Grade 5 boards (./borrowed.ts); those boards were written for
 * Grade 5, and a reading pass over every Grade 4 scene they make (design/living-maths/G4-CENSUS.md,
 * "Grade 4 gate") found four ways a scene that is true can still be wrong for a 9-year-old:
 *
 *   words       the spoken lines use a word Grade 4 has not met ("variable", "transpose", ...);
 *   negative    the board writes a number below zero ("−2 × 3" in a check, "3 × (−c)");
 *   hand-back   the scene does fewer than two steps of real working and then hands back to the
 *               lesson (one conversion, one area) — the child watches a moment, then the rest
 *               of the question plays on the ordinary board;
 *   last step   the place board animates only the lesson's last column sum, on a number the lesson
 *               worked out before the scene ("98 + 47" taught as "130 + 15 = 145").
 *
 * A scene with any of these is not served to Grade 4 (the registry tries the chapter's next board,
 * then the ordinary lesson plays). Every rule only takes scenes away: no truth check is loosened
 * and no scene is changed. Grade 5 never passes through here.
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe: no server imports.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { LivingLesson } from './lessonParts';
import { numbersIn } from './lessonParts';
import type { SceneBase } from './scene';

/**
 * Words and phrases a Grade 4 Living scene may not say (spoken lines, turns, replies). Grade 4 meets
 * equations, letters for numbers and like terms, so those stay; algebra's grown-up words do not.
 */
export const G4_DISALLOWED_WORDS: ReadonlyArray<RegExp> = [
  /\bvariables?\b/i,
  /\bcoefficients?\b/i,
  /\btranspos\w*/i,
  /\bintegers?\b/i,
  /\bnegative\b/i,
  /\bLHS\b|\bRHS\b/,
  /\bsimultaneous\b/i,
  /\breciprocals?\b/i,
  /\bexponents?\b|\bindices\b/i,
  /\bpolynomials?\b/i,
  /\bidentity\b/i,
  /\bsubstitut\w*/i,
  /\badditive inverse\b|\bmultiplicative inverse\b/i,
  /\bcubed\b|\bcube of\b/i,
];

/** A hand-back needs at least this many steps of real working on the board. */
export const G4_MIN_HANDBACK_STEPS = 2;

/** A number below zero, as a board writes it: "−3" at the start or after ( = × ÷ { [ ,; "(−"; "× −". */
const NEGATIVE = /(^|[(=×÷{[,]\s*)−\d|\(\s*−|[×÷]\s*−/;

/**
 * Keys whose strings are not a number the board writes as a value: ids, exact values kept for
 * checks, a token's sign, and the sequence strip's jump labels ("−4" is a jump down by 4).
 */
const NOT_SHOWN = new Set(['id', 'ids', 'sign', 'value', 'values', 'arcs', 'shows', 'run']);

interface LooseLine {
  kind?: string;
  work?: { kind?: string };
  frames: Array<Record<string, unknown>>;
}

function linesOf(scene: SceneBase): LooseLine[] {
  return scene.lines as unknown as LooseLine[];
}

/** Every spoken line of a scene: what it says, its turns' prompts, choices, hints and replies. */
export function spokenLinesOf(scene: SceneBase): string[] {
  const out: string[] = [];
  for (const line of linesOf(scene)) {
    for (const f of line.frames) {
      if (typeof f.say === 'string') out.push(f.say);
      const ask = f.ask as { prompt?: unknown; ifNot?: unknown; choices?: unknown; replies?: unknown } | undefined;
      if (!ask) continue;
      if (typeof ask.prompt === 'string') out.push(ask.prompt);
      if (typeof ask.ifNot === 'string') out.push(ask.ifNot);
      if (Array.isArray(ask.choices)) for (const c of ask.choices) if (typeof c === 'string') out.push(c);
      if (ask.replies && typeof ask.replies === 'object') {
        for (const r of Object.values(ask.replies as Record<string, unknown>)) if (typeof r === 'string') out.push(r);
      }
    }
  }
  return out;
}

function negativeShown(o: unknown, found: string[]): void {
  if (typeof o === 'string') {
    if (NEGATIVE.test(o)) found.push(o);
  } else if (Array.isArray(o)) {
    for (const v of o) negativeShown(v, found);
  } else if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) if (!NOT_SHOWN.has(k)) negativeShown(v, found);
  }
}

/**
 * Steps of real working a scene does: each line that works something out (a new line made from
 * the one above, a calculation on the geometry stage), and each distinct sum written in a board's
 * ledger (the bar, ratio and ladder boards work on one line). Checks are not counted.
 */
export function workingSteps(scene: SceneBase): number {
  let lines = 0;
  const sums = new Set<string>();
  for (const line of linesOf(scene)) {
    const kind = line.kind ?? line.work?.kind;
    if (kind === 'check') continue;
    if (kind === 'solve') {
      for (const f of line.frames) {
        if (typeof f.ledger === 'string') sums.add(f.ledger);
        else if (f.move) sums.add(JSON.stringify(f.move));
      }
      continue;
    }
    if (line.work?.kind === 'calc' || line.frames.some((f) => f.from !== undefined)) lines++;
  }
  return lines + sums.size;
}

/**
 * Numbers the lesson's lines work out (the right side of "a op b = c", one number), in order.
 * A fraction turned into a number counts too ("75/100 = 0.75").
 */
function workedOut(lines: string[]): number[] {
  const out: number[] = [];
  for (const text of lines) {
    const parts = text.split('=');
    if (parts.length < 2) continue;
    if (!/[+−×÷/]/.test(parts[0])) continue;
    const right = parts[parts.length - 1].trim();
    if (/[+−×÷]/.test(right.replace(/^−/, ''))) continue;
    const ns = numbersIn(right);
    if (ns.length === 1) out.push(ns[0]);
  }
  return out;
}

/** Numbers in the lesson's given lines (the question as printed). */
function givenNumbers(beats: TeachBeat[]): Set<number> {
  const out = new Set<number>();
  for (const b of beats) {
    for (const op of b.board ?? []) {
      if (op.op === 'write' && op.tone === 'given') for (const n of numbersIn(op.text)) out.add(n);
    }
  }
  return out;
}

interface PlaceLike {
  board?: string;
  rows?: Array<{ role: string; value: string }>;
}

/**
 * The place board animating only a last step: its scene starts an operation (a column sum or a
 * slide) from a number that is not in the question but that the lesson worked out before the scene.
 */
function lastStepOnly(lesson: LivingLesson, beats: TeachBeat[]): string | null {
  const scene = lesson.scene as SceneBase & PlaceLike;
  if (scene.board !== 'place' || !scene.rows) return null;
  if (!scene.rows.some((r) => r.role === 'result')) return null;
  const starts: number[] = [];
  for (const r of scene.rows) {
    if (r.role === 'result') break;
    if (r.role === 'operand' || r.role === 'number') starts.push(Number(r.value));
  }
  const worked = new Set(workedOut(lesson.story));
  const given = givenNumbers(beats);
  const from = starts.find((v) => worked.has(v) && !given.has(v));
  return from === undefined ? null : `last step only: starts from ${from}, which the lesson worked out first`;
}

/** Why a Living lesson must not be shown to a Grade 4 child; empty when it may be. */
export function g4GateProblems(lesson: LivingLesson, beats: TeachBeat[]): string[] {
  const out: string[] = [];
  const spoken = spokenLinesOf(lesson.scene);
  for (const w of G4_DISALLOWED_WORDS) {
    const hit = spoken.find((s) => w.test(s));
    if (hit) out.push(`word: ${w.source} in "${hit}"`);
  }
  const neg: string[] = [];
  negativeShown(lesson.scene, neg);
  if (neg.length > 0) out.push(`negative number shown: ${neg[0]}`);
  if (lesson.after.length > 0) {
    const steps = workingSteps(lesson.scene);
    if (steps < G4_MIN_HANDBACK_STEPS) out.push(`hand-back after ${steps} step(s) of working`);
  }
  const last = lastStepOnly(lesson, beats);
  if (last) out.push(last);
  return out;
}
