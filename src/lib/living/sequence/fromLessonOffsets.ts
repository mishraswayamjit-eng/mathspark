/**
 * The sequence strip's reader for gr5_placevalue (number round three,
 * design/living-maths/boards/number-round3.md). One shape only, read exactly; anything else is
 * refused, and the general reader (fromLesson.ts) is never tried in this chapter:
 *
 *   steps from a start  "(f − 9) is even. The 25th odd number after it?", then the lesson's
 *                       steps "1st odd: start + 1", "2nd odd: start + 3", "3rd odd: start + 5"
 *                       and its count "25 − 1 = 24", "24 × 2 = 48", "1 + 48 = 49": the strip
 *                       is the steps 1, 3, 5, … from the start and the far term is how far the
 *                       25th is. The lesson then writes "25th odd: (f − 9) + 49" and its own
 *                       ending puts the steps back on the start (the key is a letter sum);
 *   counted             "the 27th even number after 27" and straight after it the run the lesson
 *                       walks, "28, 30, 32, 34, …": a far term counted from the nearest even
 *                       (odd) number, as in gr5_mixed (fromLessonMixed.ts), ending on the key.
 *
 * The lesson must work the scene's route: its three count lines are exactly the scene's rows,
 * they are the only working between its steps and its "25th odd:" line, and that line adds (or,
 * before, takes away) the scene's far term from the very start the question names. Nothing here
 * grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, writesOf, type Written } from '../lessonParts';
import { refuse } from './num';
import { findRun, type SequenceRead } from './fromLesson';
import type { SeqOffsets, SequenceScene } from './types';

const ASK = /^\((.+)\) is (even|odd|a 2-digit prime)\. The (\d+)(?:st|nd|rd|th) (even|odd) number (before|after) it\?$/;
const PRIME_ODD = /^2-digit prime, so \((.+)\) is odd$/;
const STEP = /^(1st|2nd|3rd) (even|odd): start ([+−]) (\d+)$/;
const AT = /^(\d+)(?:st|nd|rd|th) (even|odd): (\(.+\)) ([+−]) (\d+)$/;
const COUNTED_PLACE = /^the (\d+)(?:st|nd|rd|th) (even|odd) number (before|after) (\d+)$/;
/** A finished sum: "25 − 1 = 24". */
const SUM = /^\d+(?: [−+×÷] \d+)+ = \d+$/;

function norm(text: string): string {
  return text.replace(/[–-](?=\s)/g, '−').replace(/\s+/g, ' ').trim();
}

const after = (w: Written, x: Written) => x.beat > w.beat || (x.beat === w.beat && x.op > w.op);

/** "(f − 9)" said aloud: "f minus 9". */
function sayStart(start: string): string {
  return start.replace(/[()]/g, '').replace(/−/g, 'minus').replace(/\+/g, 'plus').replace(/\s+/g, ' ').trim();
}

export interface OffsetsRead extends SequenceRead {
  /** The beat where the lesson puts the far term on the start ("25th odd: (f − 9) + 49"). */
  reached: number;
}

/** What a gr5_placevalue lesson asks of the strip, or a refusal. */
export function readSequenceOffsets(questionId: string, beats: TeachBeat[]): OffsetsRead {
  const answered = answeredAt(beats);
  if (answered < 0) refuse('the lesson never writes its answer');
  const writes = writesOf(beats).map((w) => ({ ...w, text: norm(w.text) }));
  const asks = writes.filter((w) => ASK.test(w.text));
  if (asks.length !== 1) refuse('no "the Nth odd (even) number after it" question line');
  const ask = asks[0];
  const m = ASK.exec(ask.text)!;
  const start = `(${m[1]})`;
  const target = Number(m[3]);
  const kind = m[4] as 'even' | 'odd';
  const dir = m[5] as 'before' | 'after';
  let startKind: 'even' | 'odd';
  if (m[2] === 'a 2-digit prime') {
    // Only with the lesson's own reason: a prime with 2 digits is odd.
    const why = writes.find((w) => after(ask, w) && PRIME_ODD.test(w.text));
    if (!why || `(${PRIME_ODD.exec(why.text)![1]})` !== start) refuse('the lesson does not say why the prime start is odd');
    startKind = 'odd';
  } else startKind = m[2] as 'even' | 'odd';
  if (startKind === kind) refuse('the start is the kind that is counted');
  // The three steps, in order, each of the kind counted, the right way.
  const steps = writes.filter((w) => STEP.test(w.text));
  if (steps.length !== 3 || !after(ask, steps[0])) refuse('not three steps from the start');
  const sign = dir === 'after' ? '+' : '−';
  steps.forEach((w, i) => {
    const s = STEP.exec(w.text)!;
    if (s[1] !== ['1st', '2nd', '3rd'][i] || s[2] !== kind || s[3] !== sign || Number(s[4]) !== 2 * i + 1) refuse('the steps are not 1, 3, 5 the right way');
  });
  // The lesson puts the far term back on the start.
  const at = writes.find((w) => after(steps[2], w) && AT.test(w.text));
  if (!at) refuse('the lesson never puts the far term on the start');
  const a = AT.exec(at.text)!;
  if (Number(a[1]) !== target || a[2] !== kind || a[3] !== start || a[4] !== sign || Number(a[5]) !== 2 * target - 1) refuse('the lesson puts another number on the start');
  if (at.beat >= answered || at.beat >= beats.length - 1) refuse('nothing after the hand-back point');
  const offsets: SeqOffsets = { start, startSaid: sayStart(start), startKind, kind, dir };
  return {
    input: { id: questionId, mode: 'far', target, terms: [1, 3, 5].map((v, k) => ({ pos: k + 1, text: String(v) })), offsets },
    start: { beat: steps[0].beat, op: steps[0].op },
    reached: at.beat,
  };
}

/** "the 27th even number after 27", then the run the lesson walks straight after it. */
export function readCountedPlace(questionId: string, beats: TeachBeat[]): SequenceRead {
  const answered = answeredAt(beats);
  if (answered < 0) refuse('the lesson never writes its answer');
  const writes = writesOf(beats).filter((w) => w.beat < answered).map((w) => ({ ...w, text: norm(w.text) }));
  const asks = writes.filter((w) => COUNTED_PLACE.test(w.text));
  if (asks.length !== 1) refuse('no "the Nth even (odd) number after a number" line');
  const m = COUNTED_PLACE.exec(asks[0].text)!;
  const next = writes.find((x) => after(asks[0], x));
  const run = next ? findRun(next.text) : null;
  if (!next || !run || !run.ellipsis || run.end || run.items.some((it) => it.gap || !/^\d+$/.test(it.text)) || run.label || run.rest) {
    refuse('the lesson does not walk the run straight after the question');
  }
  return {
    input: {
      id: questionId, mode: 'far', target: Number(m[1]),
      terms: run.items.map((it, k) => ({ pos: k + 1, text: it.text })),
      counted: { from: Number(m[4]), kind: m[2] as 'even' | 'odd', dir: m[3] as 'before' | 'after' },
    },
    start: { beat: next.beat, op: next.op },
  };
}

/**
 * The lesson works the scene's own route: the scene's count, jumps and far-term rows are the
 * lesson's own lines, and they are all the working it writes between its steps and its line that
 * puts the far term on the start.
 */
export function offsetsRouteAgrees(scene: SequenceScene, beats: TeachBeat[], read: OffsetsRead): boolean {
  const key = scene.lines.filter((l) => l.kind === 'count' || l.kind === 'multiply' || l.kind === 'fill').map((l) => norm(l.text ?? ''));
  if (key.length !== 3) return false;
  const between = writesOf(beats)
    .filter((w) => (w.beat > read.start.beat || (w.beat === read.start.beat && w.op >= read.start.op)) && w.beat < read.reached)
    .map((w) => norm(w.text))
    .filter((t) => SUM.test(t));
  return between.length === 3 && between.every((t, i) => t === key[i]);
}
