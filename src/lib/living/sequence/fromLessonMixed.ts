/**
 * The sequence strip's lesson reader for gr5_mixed (round three,
 * design/living-maths/boards/mixed-round3.md). Only two shapes, read exactly; anything else is
 * refused, and the general reader (fromLesson.ts) is never tried in this chapter:
 *
 *   counted  "23rd even number before 105 = ?" and then the run the lesson walks, "104, 102,
 *            100, 98, …": a far term counted from the nearest even (odd) number, 2 apart;
 *   firstN   "1 + 2 + 3 + ... + 27 + 28": the first n natural numbers added by pairing the ends;
 *   middle   "5 consecutive even numbers, sum = 80" and "we want the fourth one": the middle is the
 *            total shared by the count, every box is filled stepping out from it, and the place
 *            asked for is ringed.
 *
 * The lesson must work the same route the scene shows: every sum the lesson writes whose left
 * side is a row of the scene says the same, and the scene's key rows (the jumps multiplied and
 * the far term; the first pair and the product of the pairs) are rows the lesson writes itself.
 * Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, writesOf } from '../lessonParts';
import { findRun, type SequenceRead } from './fromLesson';
import { q } from '../build/rational';
import { refuse } from './num';
import type { SequenceScene } from './types';

const COUNTED = /^(\d+)(?:st|nd|rd|th) (even|odd) number (before|after) (\d+) = \?$/;
const MIDDLE_SUM = /^(\d+) consecutive (?:(odd|even|natural) )?numbers, sum = (\d+)$/;
const PLACES: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7 };
const ASKED_PLACE = /\bwe want the (first|second|third|fourth|fifth|sixth|seventh) (?:one|number)\b/i;
const PLUS_RUN = /^1 \+ 2 \+ 3 \+ (?:\.\.\.|…) \+ (\d+) \+ (\d+)$/;
/** A finished sum the lesson writes: "22 × 2 = 44", "104 − 44 = 60". */
const SUM = /^\d+(?: [−+×÷] \d+)+ = \d+$/;

function norm(text: string): string {
  return text.replace(/[–-](?=\s)/g, '−').replace(/\s+/g, ' ').trim();
}

/** What a gr5_mixed lesson asks of the strip, with where the scene starts. */
export function readSequenceMixed(questionId: string, beats: TeachBeat[]): SequenceRead {
  const answered = answeredAt(beats);
  if (answered < 0) refuse('the lesson never writes its answer');
  const writes = writesOf(beats).filter((w) => w.beat < answered);

  for (const w of writes) {
    const m = COUNTED.exec(norm(w.text));
    if (!m) continue;
    const target = Number(m[1]);
    const from = Number(m[4]);
    // The run the lesson walks, straight after the question line.
    const after = writes.filter((x) => x.beat > w.beat || (x.beat === w.beat && x.op > w.op));
    const runLine = after.find((x) => findRun(x.text) !== null);
    if (!runLine || runLine !== after[0]) refuse('the lesson does not walk the run straight after the question');
    const run = findRun(runLine.text)!;
    if (!run.ellipsis || run.end || run.items.some((it) => it.gap || !/^\d+$/.test(it.text)) || run.label || run.rest) refuse('the run is not a plain walk of numbers');
    return {
      input: {
        id: questionId, mode: 'far', target,
        terms: run.items.map((it, k) => ({ pos: k + 1, text: it.text })),
        counted: { from, kind: m[2] as 'even' | 'odd', dir: m[3] as 'before' | 'after' },
      },
      start: { beat: runLine.beat, op: runLine.op },
    };
  }

  for (const w of writes) {
    const m = PLUS_RUN.exec(norm(w.text));
    if (!m) continue;
    const n = Number(m[2]);
    if (Number(m[1]) !== n - 1 || n < 4) refuse('the sum is not 1 to n in order');
    return { input: { id: questionId, mode: 'sum', terms: [], count: n, firstN: 'natural', unit: 'numbers' }, start: { beat: w.beat, op: w.op } };
  }
  for (const w of writes) {
    const m = MIDDLE_SUM.exec(norm(w.text));
    if (!m) continue;
    const count = Number(m[1]);
    const kind = (m[2] ?? 'natural') as 'natural' | 'odd' | 'even';
    const sum = Number(m[3]);
    const asked = beats.slice(0, answered).map((b) => ASKED_PLACE.exec(b.say)).find(Boolean);
    if (!asked) refuse('the lesson never says which place it wants');
    const after = writes.find((x) => x.beat > w.beat || (x.beat === w.beat && x.op > w.op));
    if (!after) refuse('no working after the goal');
    return {
      input: {
        id: questionId, mode: 'middle', terms: [],
        middle: { count, average: q(sum, count), step: kind === 'natural' ? 1 : 2, kind, pick: 'largest', sum: q(sum), place: PLACES[asked[1].toLowerCase()] },
      },
      start: { beat: after.beat, op: after.op },
    };
  }
  refuse('no shape the strip reads in this chapter');
}

/**
 * The lesson works the scene's own route: every sum it writes with the left side of a scene row
 * says the same, and the scene's key rows are rows the lesson writes.
 */
export function mixedRouteAgrees(scene: SequenceScene, beats: TeachBeat[]): boolean {
  const lessonRows = writesOf(beats).map((w) => norm(w.text)).filter((t) => SUM.test(t));
  const rows = scene.lines.filter((l) => l.text).map((l) => norm(l.text as string));
  const byLeft = new Map(rows.map((r) => [r.split(' = ')[0], r]));
  for (const r of lessonRows) {
    const mine = byLeft.get(r.split(' = ')[0]);
    if (mine !== undefined && mine !== r) return false;
  }
  const key = scene.mode === 'far'
    ? scene.lines.filter((l) => l.kind === 'multiply' || l.kind === 'fill')
    : scene.mode === 'middle'
      ? scene.lines.filter((l) => l.kind === 'middle' || l.kind === 'check')
      : scene.lines.filter((l, i) => l.kind === 'result' || (l.kind === 'pair' && scene.lines.findIndex((x) => x.kind === 'pair') === i));
  if (key.length !== 2) return false;
  return key.every((l) => lessonRows.includes(norm(l.text ?? '')));
}
