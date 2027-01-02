// The quest trail (design/adventure/ADVENTURE-2-PLAN.md 2.4): one stepping stone per
// question in the session, coloured by the session's REAL results, and the child's
// pennant one stone further on for each answered question. Nothing here is stored or
// sent anywhere: it is worked out from the practice screen's own state every render.
//
//   gold     right first time (the graded first answer was right)
//   learned  crossed with help: the first answer was a miss, the help ladder ran
//            (kind line, hint, one more go, the verified steps). Never red, never lost.
//   here     the question on screen, not settled yet (including a first miss with one
//            more go still open)
//   ahead    still to come
//
// Pure: no React, no browser, no look. Unit tested (src/lib/adventure/__tests__).

export type StoneState = 'gold' | 'learned' | 'here' | 'ahead';

export interface TrailInput {
  /** The session's graded first answers so far, in order (true = right first time). */
  results: ReadonlyArray<boolean>;
  /** Index of the question on screen in the main session (0-based). */
  index: number;
  /** Questions in the session (LESSON_SIZE). */
  total: number;
  /** The question on screen is answered and its answer is showing (the help ladder is over). */
  settled: boolean;
  /** The review round ("Look again with Sparky"): every stone is crossed, the pennant is at camp. */
  reviewing?: boolean;
}

export interface Trail {
  /** One state per question, `total` of them. Camp comes after the last. */
  stones: StoneState[];
  /** Where the pennant stands: 0 to total-1 on a stone, `total` at camp. */
  pennant: number;
  /** Stones crossed so far. */
  crossed: number;
  /** Of those, right first time. */
  right: number;
}

function clampInt(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.floor(n)));
}

export function trailState(input: TrailInput): Trail {
  const total = clampInt(input.total, 1, 50);
  const index = clampInt(input.index, 0, total - 1);
  const results = input.results.slice(0, total);
  const reviewing = input.reviewing === true;
  // Stones crossed: every answered question before this one, and this one once it has settled.
  const crossed = reviewing ? results.length : Math.min(results.length, input.settled ? index + 1 : index);
  const stones: StoneState[] = [];
  let right = 0;
  for (let i = 0; i < total; i++) {
    if (i < crossed) {
      stones.push(results[i] ? 'gold' : 'learned');
      if (results[i]) right += 1;
    } else if (!reviewing && i === index) {
      stones.push('here');
    } else {
      stones.push('ahead');
    }
  }
  const pennant = reviewing ? total : input.settled ? Math.min(index + 1, total) : index;
  return { stones, pennant, crossed, right };
}

/**
 * What a screen reader hears for the trail: "Question 4 of 10, 3 right so far." In the
 * review round: "Looking again: question 2 of 3."
 */
export function trailSummary(input: TrailInput & { review?: { index: number; total: number } }): string {
  if (input.reviewing && input.review) {
    return `Looking again: question ${input.review.index + 1} of ${input.review.total}.`;
  }
  const t = trailState(input);
  const total = clampInt(input.total, 1, 50);
  const index = clampInt(input.index, 0, total - 1);
  return `Question ${index + 1} of ${total}, ${t.right} right so far.`;
}

/**
 * Where each stone sits on the trail, as percentages of the trail's box (x across,
 * y down): a gentle wave from the start shore to camp. `count` includes camp.
 */
export function stonePositions(count: number): Array<{ x: number; y: number }> {
  const n = clampInt(count, 2, 51);
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out.push({ x: 7 + t * 85, y: 56 + 24 * Math.sin(i * 0.9 + 0.4) * (i === n - 1 ? 0.4 : 1) });
  }
  return out;
}

/** A smooth SVG path through the stones (in a 0 to 100 box), for the dotted trail line. */
export function trailPathD(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  let d = `M${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const mx = (a.x + b.x) / 2;
    d += ` C${mx.toFixed(2)} ${a.y.toFixed(2)} ${mx.toFixed(2)} ${b.y.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
  }
  return d;
}
