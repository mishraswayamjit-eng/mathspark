/**
 * The digit-test scene of the factor tree board: Living Maths for a divisibility question
 * whose "Explain it to me" lesson uses a digit rule.
 *
 * The lesson (written and checked offline) supplies what is asked; the generator
 * (digitBuild.ts) works the rule out on the digits. A Living lesson has two parts here
 * (src/lib/living/lessonParts.ts): the lesson's own beats before its working (the
 * question, the rule and its turns), played as written; then the Living scene, which ends
 * on the keyed answer.
 *
 * It is used only when every one of these holds:
 *   - the lesson's question line is "Which number is divisible by 12?" and it writes the
 *     numbers to test one by one ("3596", "1452", …); or it is a pattern with stars,
 *     "7✻✻5 is divisible by 9 (same digit twice)", and the lesson asks for the smallest
 *     or the largest digit (never both); or it is "527 × 308 + ? is divisible by 5" (or
 *     "− ?", or 10) and the lesson's first working line multiplies the last digits;
 *   - the lesson already teaches with the same digit rule (a digit sum written for 3 and 9,
 *     "last two digits" for 4, "last three digits" for 8, "1st and 3rd" for 11, even or odd
 *     for 2, 6 and 18);
 *   - its working starts before its answer (a lesson that answers first gets no scene);
 *   - the scene's value is the keyed answer, exactly one number;
 *   - the scene passes every truth rule (digitProblems).
 * Otherwise the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, keyedIs, writesOf, type LivingLesson } from '../lessonParts';
import { buildDigitScene, DIGIT_DIVISORS, MISSING_DIVISORS, NUDGE_DIVISORS, type DigitSceneInput } from './digitBuild';
import { digitProblems } from './digitChecks';
import { STAR, type DigitScene } from './digitTypes';

const WHICH = /^Which number is divisible by (\d+)\?$/;
const NUDGE = /^(\d+) × (\d+) ([+−]) \? is divisible by (\d+)$/;
const PATTERN = new RegExp(`^([0-9${STAR}]{3,6}) is (?:divisible by|a multiple of) (\\d+)\\b(.*)$`);
/** A digit sum the lesson writes: "7 + 8 + 3 + 0 = 18", "12 + 3 + 3 = 18". */
const DIGIT_SUM = /^\d+(?: \+ \d+)+ = \d+$/;

/** Does the lesson teach this divisor with the rule the scene uses? */
function lessonUses(beats: TeachBeat[], before: number, divisor: number): boolean {
  const said = beats.slice(0, before + 1).map((b) => b.say).join(' ');
  const sums = writesOf(beats).some((w) => w.beat <= before && DIGIT_SUM.test(w.text.trim()));
  switch (divisor) {
    case 2: return /\b(even|odd)\b/i.test(said);
    case 3:
    case 9: return sums;
    case 4: return /\blast two digits\b/i.test(said);
    case 8: return /\blast three digits\b/i.test(said);
    case 11: return /\b1st and 3rd\b/i.test(said);
    case 6:
    case 18: return sums && /\b(even|odd)\b/i.test(said);
    case 12: return sums && /\blast two digits\b/i.test(said);
    default: return false;
  }
}

export function digitsFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<DigitScene> | null {
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const writes = writesOf(beats).filter((w) => w.beat < answered);

  let input: DigitSceneInput | null = null;
  let start: { beat: number; op: number } | null = null;
  for (let i = 0; i < writes.length; i++) {
    const w = writes[i];
    const text = w.text.trim();
    const which = WHICH.exec(text);
    if (which) {
      const divisor = Number(which[1]);
      if (!DIGIT_DIVISORS.has(divisor)) return null;
      const lone = writes.slice(i + 1).filter((x) => /^\d{2,6}$/.test(x.text.trim()));
      if (lone.length < 2) return null;
      const numbers = lone.map((x) => Number(x.text.trim()));
      if (new Set(numbers).size !== numbers.length) return null;
      if (!lessonUses(beats, answered, divisor)) return null;
      input = { id: questionId, mode: 'which', divisor, numbers };
      start = { beat: lone[0].beat, op: lone[0].op };
      break;
    }
    const nudge = NUDGE.exec(text);
    if (nudge) {
      const divisor = Number(nudge[4]);
      if (!NUDGE_DIVISORS.has(divisor)) return null;
      const a = Number(nudge[1]);
      const b = Number(nudge[2]);
      // The lesson teaches the same way: the last digits alone, multiplied.
      const unit = `${a % 10} × ${b % 10} = ${(a % 10) * (b % 10)}`;
      const first = writes.slice(i + 1).find((x) => x.beat > w.beat);
      if (!first || first.text.trim() !== unit) return null;
      input = { id: questionId, mode: 'nudge', divisor, factors: [a, b], direction: nudge[3] === '+' ? 'add' : 'take' };
      start = { beat: first.beat, op: first.op };
      break;
    }
    const pattern = PATTERN.exec(text);
    if (pattern) {
      const divisor = Number(pattern[2]);
      if (!MISSING_DIVISORS.has(divisor)) return null;
      const stars = Array.from(pattern[1]).filter((c) => c === STAR).length;
      if (stars === 0) return null;
      // Several stars must be one digit, and the lesson must say so.
      if (stars > 1 && !/same digit/i.test(pattern[3])) return null;
      const upTo = beats.slice(0, answered + 1);
      const words = [...upTo.map((b) => b.say), ...writesOf(upTo).map((x) => x.text)].join(' ');
      const small = /\bsmallest digit\b/i.test(words);
      const large = /\blargest digit\b/i.test(words);
      if (small === large) return null;
      if (!lessonUses(beats, answered, divisor)) return null;
      const next = writes.slice(i + 1).find((x) => x.beat > w.beat);
      if (!next) return null;
      input = { id: questionId, mode: 'missing', divisor, pattern: pattern[1], pick: small ? 'smallest' : 'largest' };
      start = { beat: next.beat, op: next.op };
      break;
    }
  }
  if (!input || !start) return null;
  // A lesson that answers before it works gets no scene.
  if (answered <= start.beat) return null;
  const scene = buildDigitScene(input);
  if (!scene) return null;
  if (!keyedIs(correctOptionText, scene.answer)) return null;
  if (digitProblems(scene).length > 0) return null;
  return assembleLesson(beats, scene, start);
}
