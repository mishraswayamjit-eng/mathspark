/**
 * The sequence strip's Grade 4 pass (design/living-maths/G4-PLAN.md, Phase 2). Grade 4 topics
 * borrow gr5_sequences (src/lib/living/borrowed.ts); this pass is tried there only after every
 * Grade 5 reading has refused, so every scene served before stays exactly as it was.
 *
 * Grade 4 lessons write the same patterns a little differently. Before the general reader
 * (fromLesson.ts) reads one again, three habits are put into the Grade 5 lessons' words; the
 * lesson's numbers are never changed, and the lesson that plays is the lesson as written:
 *   - a star for the hidden term ("48, 51, 57, 69, ★") is read as "?";
 *   - a turn that asks "Which of these rules works?" (or "Which of these also works?") is the
 *     lesson's own turn, not a "which of the following" reasoning question, so that sentence is
 *     left out of what the reader looks at;
 *   - a sum written with plus signs ("1 + 3 + 5 + ... + 19 = ?") is read as the run
 *     "1, 3, 5, ..., 19" whose total is asked.
 * The general reader then reads it with the Grade 4 readings switched on (G4Reading), and every
 * Grade 5 rule stands: one rule must fit every printed term, every jump note must be true, the
 * scene must pass every truth rule and end on the keyed answer (or hand back where the lesson
 * writes its value). Nothing here grades, scores or saves.
 */

import type { BoardOp, TeachBeat } from '@/lib/teach/types';
import { opsBetween, writesOf, type LivingLesson } from '../lessonParts';
import type { SceneBase } from '../scene';

/** "1 + 3 + 5 + ... + 19 = ?": three or more terms, an ellipsis, the last term. */
const PLUS_RUN = /^(\d+(?: \+ \d+){2,}) \+ (?:\.\.\.|…) \+ (\d+) = \?$/;
/** The lesson's own turn about which rule fits, not a reasoning question. */
const RULE_TURN = /[^.?!]*\bWhich of these (?:rules|also)\b[^.?!]*[.?!]\s*/g;

function readAs(text: string): string {
  const t = text.trim();
  const p = PLUS_RUN.exec(t);
  if (p) return `${p[1].split(' + ').join(', ')}, ..., ${p[2]} = total?`;
  return text.replace(/★/g, '?');
}

/**
 * The lesson as the reader looks at it in the Grade 4 pass: the same beats, the same board ops
 * and the same number of written lines, with the three habits above put into Grade 5 words.
 */
export function g4Reading(beats: TeachBeat[]): TeachBeat[] {
  return beats.map((b) => ({
    ...b,
    say: b.say.replace(RULE_TURN, '').trim() || b.say,
    ...(b.board
      ? {
          board: b.board.map((op): BoardOp => {
            if (op.op === 'write') return { ...op, text: readAs(op.text) };
            if (op.op === 'note' && op.target.text.includes('★')) return { ...op, target: { ...op.target, text: op.target.text.replace(/★/g, '?') } };
            return op;
          }),
        }
      : {}),
  }));
}

/**
 * The Living lesson cut from the lesson as written: a lesson made from g4Reading(beats) has the
 * same beats and the same written lines in the same places, so its intro, story and ending are
 * taken again from the lesson itself (the child hears and sees the lesson's own words).
 */
export function asWritten<S extends SceneBase>(beats: TeachBeat[], read: LivingLesson<S>): LivingLesson<S> {
  const startBeat = read.intro.length;
  const story = writesOf(beats).slice(0, read.story.length).map((w) => w.text);
  if (read.after.length === 0) return { scene: read.scene, intro: beats.slice(0, startBeat), story, after: [], solvedOps: [] };
  const reached = beats.length - read.after.length - 1;
  return { scene: read.scene, intro: beats.slice(0, startBeat), story, after: beats.slice(reached + 1), solvedOps: opsBetween(beats, startBeat, reached) };
}
