/**
 * The sequence strip's reader for patterns made from simpler rows (number round three,
 * design/living-maths/boards/number-round3.md). gr5_sequences only, tried only when the general
 * reader (fromLesson.ts) refuses, so every scene served before stays exactly as it was.
 *
 * The lesson must work the pattern the way the scene draws it, and say so in its own rows:
 *   square    "49 = 7 × 7" and "squaring: 7, 6, 5, 4, ?"      each term a number times itself
 *   cube      "125 = 5 × 5 × 5" and "cubing: 5, 4, 3, 2, 1"    a number times itself twice
 *   frac      "tops: 1, 1, 1" and "bottoms: 2, 3, 4"           a top over a bottom
 *   repdigit  "digits: 8, 6, 4, 2" and "times written: 4, 3, 2, 1"
 * Every value the lesson lists in those rows must be the scene's row value at that place; for
 * square and cube, every row of the scene that fills a box ("3 × 3 = 9") is a line the lesson
 * writes itself; the terms are only gaps, never an ellipsis; and the scene ends on the keyed
 * answer, exactly as printed. Anything else is refused. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, writesOf } from '../lessonParts';
import { findRun, type SequenceRead } from './fromLesson';
import { parseTerm, refuse } from './num';
import type { SequenceScene } from './types';

type Maker = 'square' | 'cube' | 'frac' | 'repdigit';

/** The lesson's own rows, by maker: the label each row line starts with. */
const ROW_LABELS: Record<Maker, RegExp[]> = {
  square: [/^squaring:\s*/i],
  cube: [/^cubing:\s*/i],
  frac: [/^tops:\s*/i, /^bottoms:\s*/i],
  repdigit: [/^digits:\s*/i, /^times written:\s*/i],
};

function norm(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** The listed values of a row line: numbers, or null for a gap ("?", "__"). */
function listed(text: string, label: RegExp): Array<number | null> | null {
  const body = norm(text).replace(label, '');
  const items = body.split(/\s*,\s*/);
  if (items.length < 3) return null;
  const out: Array<number | null> = [];
  for (const it of items) {
    if (/^(?:\?|_{1,3}|□)$/.test(it)) out.push(null);
    else if (/^\d+$/.test(it)) out.push(Number(it));
    else return null;
  }
  return out;
}

export function readSequenceBuilt(questionId: string, beats: TeachBeat[]): SequenceRead & { maker: Maker } {
  const answered = answeredAt(beats);
  if (answered < 0) refuse('the lesson never writes its answer');
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const makers = (Object.keys(ROW_LABELS) as Maker[]).filter((m) => ROW_LABELS[m].every((re) => writes.some((w) => re.test(norm(w.text)))));
  if (makers.length !== 1) refuse('the lesson does not build its terms from rows');
  const maker = makers[0];
  const seq = writes.find((w) => !Object.values(ROW_LABELS).flat().some((re) => re.test(norm(w.text))) && findRun(w.text) !== null);
  if (!seq) refuse('no sequence line');
  const run = findRun(seq.text)!;
  if (run.ellipsis || run.end || run.rest) refuse('a built strip has gaps only, nothing after them');
  if (run.items.some((it) => !it.gap && !parseTerm(it.text))) refuse('a term the strip cannot hold');
  const terms = run.items.map((it, k) => (it.gap ? { pos: k + 1, gap: true as const } : { pos: k + 1, text: it.text }));
  return { input: { id: questionId, mode: 'built', terms, built: { maker } }, start: { beat: seq.beat, op: seq.op }, maker };
}

/**
 * The lesson works the scene's route: every value its row lines list is the scene's row value at
 * that place, and (square, cube) each row of the scene that fills a box is a line it writes.
 */
export function builtRouteAgrees(scene: SequenceScene, beats: TeachBeat[]): boolean {
  const b = scene.built;
  if (!b) return false;
  const maker = b.maker as Maker;
  const answered = answeredAt(beats);
  const writes = writesOf(beats).filter((w) => w.beat <= answered).map((w) => norm(w.text));
  const rowAt = (r: number, p: number) => {
    const v = b.rows[r];
    const x = (v.first.n / v.first.d) + (p - 1) * (v.step.n / v.step.d);
    return x;
  };
  for (let r = 0; r < ROW_LABELS[maker].length; r++) {
    const re = ROW_LABELS[maker][r];
    const lines = writes.filter((t) => re.test(t));
    if (lines.length === 0) return false;
    for (const t of lines) {
      const vals = listed(t, re);
      if (!vals) return false;
      if (vals.some((v, i) => v !== null && v !== rowAt(r, i + 1))) return false;
    }
  }
  if (maker === 'square' || maker === 'cube') {
    const fills = scene.lines.filter((l) => l.kind === 'fill' && l.text).map((l) => norm(l.text as string));
    if (fills.length === 0 || fills.some((f) => !writes.includes(f))) return false;
  }
  return true;
}
