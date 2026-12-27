/**
 * The fractions board ('fractions'): Living Maths for a question whose "Explain it to
 * me" lesson works with fraction bars or a fraction of a set (gr5_fractions).
 *
 * The lesson (written and checked offline) supplies the question in a fixed form:
 * its given line ("2/10 + 6/10 = ?", "Which is greater: 3/4 or 2/8?", "5/7 = ?/35",
 * "3/4 of 36 = ?", "Dev: 24 marbles, gives away 1/6"), its first figure, and its
 * answer line. The generator (build.ts) works the answer out again in exact
 * fractions. A Living lesson is made only when all of these hold:
 *   - the given line matches one of the fixed forms, before any figure is drawn;
 *   - the lesson works before it answers (a lesson that states the answer before
 *     working, a "trap" lesson, gets no scene);
 *   - the lesson's first figure shows the same fractions (or the same counters);
 *   - the scene's answer row is exactly the lesson's own answer line, and its ring
 *     is exactly the keyed option's text;
 *   - the scene passes every truth rule (checks.ts).
 * Otherwise the ordinary lesson plays. The lesson's opening (the given line, as
 * written) plays first; the scene then ends on the keyed answer and its check, so
 * nothing of the lesson's ending is needed after it.
 *
 * Nothing here grades, scores or saves, and no model is called. Pure: no React, no
 * database.
 */

import type { FigureSpec } from '@/lib/figures/types';
import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, type LivingLesson } from '../lessonParts';
import { buildFractionsScene } from './build';
import { fractionsProblems } from './checks';
import type { FracQuestion, FractionsScene } from './types';

/** Chapters (topic-tree nodes) whose questions get the fractions board. */
export const FRACTIONS_NODES: ReadonlySet<string> = new Set(['gr5_fractions']);

/** Spaces tidied and the minus sign written one way, so lines compare as written. */
function tidy(text: string): string {
  return text.replace(/[\u2212-]/g, '−').replace(/\s+/g, ' ').trim();
}

const NUM = '(\\d{1,3})';

/** The question, read from the lesson's given line. Null for anything else. */
export function parseGiven(text: string): FracQuestion | null {
  const t = tidy(text);
  let m = new RegExp(`^${NUM} ?/ ?${NUM} ?([+−]) ?${NUM} ?/ ?${NUM} ?= ?\\?$`).exec(t);
  if (m) {
    const x = { n: Number(m[1]), d: Number(m[2]) };
    const y = { n: Number(m[4]), d: Number(m[5]) };
    return { shape: m[3] === '+' ? 'add' : 'subtract', x, y };
  }
  m = new RegExp(`^Which is greater: ${NUM}/${NUM} or ${NUM}/${NUM}\\?$`).exec(t);
  if (m) return { shape: 'compare', x: { n: Number(m[1]), d: Number(m[2]) }, y: { n: Number(m[3]), d: Number(m[4]) } };
  m = new RegExp(`^${NUM} ?/ ?${NUM} ?= ?\\? ?/ ?${NUM}$`).exec(t);
  if (m) return { shape: 'equivalent', x: { n: Number(m[1]), d: Number(m[2]) }, d: Number(m[3]) };
  m = new RegExp(`^${NUM}/${NUM} of ${NUM} = \\?$`).exec(t);
  if (m) return { shape: 'ofAmount', x: { n: Number(m[1]), d: Number(m[2]) }, total: Number(m[3]) };
  m = new RegExp(`^([A-Z][a-z]{1,15}): ${NUM} ([a-z]{3,15}), gives away ${NUM}/${NUM}$`).exec(t);
  if (m) return { shape: 'setLeft', who: m[1], total: Number(m[2]), item: m[3], x: { n: Number(m[4]), d: Number(m[5]) } };
  return null;
}

/** Does the lesson's first figure show the question? (No figure: nothing to disagree with.) */
export function figureAgrees(q: FracQuestion, spec: FigureSpec | undefined): boolean {
  if (!spec) return true;
  const bars = (want: Array<{ n: number; d: number }>) =>
    spec.kind === 'fractionBars' &&
    spec.bars.length >= want.length &&
    want.every((f, i) => spec.bars[i].parts === f.d && spec.bars[i].shaded === f.n);
  switch (q.shape) {
    case 'subtract':
      // Same bottom: the lesson draws the bar we take away from; otherwise both bars.
      return q.x.d === q.y.d ? bars([q.x]) : bars([q.x, q.y]);
    case 'add':
    case 'compare':
      return bars([q.x, q.y]);
    case 'equivalent':
      return bars([q.x]);
    case 'ofAmount':
    case 'setLeft':
      if (spec.kind === 'set') return spec.total === q.total && (spec.groups === undefined || spec.groups === q.x.d);
      if (spec.kind === 'barModel') {
        const b = spec.bars[0];
        return !!b && b.segments.length === q.x.d && (b.brace ?? '').trim().split(' ')[0] === String(q.total);
      }
      return false;
  }
}

export function fractionsFromLesson(
  questionId: string,
  beats: TeachBeat[],
  correctOptionText: string,
): LivingLesson<FractionsScene> | null {
  // The given line: the first line the lesson writes, in the given pen.
  let g: { beat: number; op: number; text: string } | null = null;
  for (let b = 0; b < beats.length && !g; b++) {
    const ops = beats[b].board ?? [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.op === 'write' && op.tone === 'given') {
        g = { beat: b, op: i, text: op.text };
        break;
      }
    }
  }
  if (!g) return null;
  const question = parseGiven(g.text);
  if (!question) return null;

  // The opening (up to and including the given line) plays as written: no figure, no turn in it.
  for (let b = 0; b <= g.beat; b++) {
    if (beats[b].ask || (beats[b].board ?? []).some((op) => op.op === 'figure' || op.op === 'clear')) return null;
  }
  // The lesson must work before it answers: a trap lesson (answer first) gets no scene.
  const answered = answeredAt(beats);
  if (answered <= g.beat) return null;
  let worked = false;
  for (let b = g.beat + 1; b < answered; b++) {
    if ((beats[b].board ?? []).some((op) => op.op === 'write' && op.tone !== 'given' && op.tone !== 'answer')) worked = true;
  }
  if (!worked) return null;

  // The lesson's own answer line (the last one it writes) and its first figure.
  let answerLine: string | null = null;
  let figure: FigureSpec | undefined;
  for (let b = 0; b < beats.length; b++) {
    for (const op of beats[b].board ?? []) {
      if (op.op === 'write' && op.tone === 'answer') answerLine = op.text;
      if (op.op === 'figure' && !figure && b > g.beat) figure = op.spec;
    }
  }
  if (answerLine === null || !figureAgrees(question, figure)) return null;

  const scene = buildFractionsScene({ id: questionId, title: tidy(g.text), question, keyed: correctOptionText });
  if (!scene) return null;
  const answerRow = scene.lines.find((l) => l.kind === 'answer');
  if (!answerRow || tidy(answerRow.text) !== tidy(answerLine)) return null;
  if (fractionsProblems(scene).length > 0) return null;
  return assembleLesson(beats, scene, { beat: g.beat + 1, op: 0 });
}
