/**
 * The 'rule' digit-test scene of the factor tree board, Grade 4 only: reads a lesson that finds
 * the other number from the HCF, the LCM and one number by the rule "HCF × LCM = one number ×
 * other number" (design/living-maths/G4-PLAN.md), and builds the scene (digitRule.ts).
 *
 * It is used only when every one of these holds:
 *   - the question is a Grade 4 one (isGrade4Question), so no Grade 5 scene changes;
 *   - the lesson's question line gives "HCF = 24", "LCM = 144" and "one number = 48" (or "One
 *     number is 48"), and it writes the rule as a line, "HCF × LCM = one number × other number"
 *     (or "first number × second number"), and says "H C F" and "L C M" aloud;
 *   - after the rule it multiplies the HCF and the LCM ("24 × 144 = 3456", or "2040 × 8 =
 *     16320", the LCM first), then divides that by the number it knows ("3456 ÷ 48 = 72") by
 *     the beat where it answers; the scene starts at its product line (the question and the
 *     rule stay on the story card, as the lesson wrote them);
 *   - the scene's value is the keyed answer, and the scene passes every truth rule
 *     (digitProblems).
 * Otherwise null, and the ordinary lesson plays. Nothing here grades, scores or saves.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { answeredAt, assembleLesson, keyedIs, writesOf, type LivingLesson } from '../lessonParts';
import { isGrade4Question } from '../expr/grade4';
import { buildDigitScene } from './digitBuild';
import { digitProblems } from './digitChecks';
import type { DigitScene } from './digitTypes';

const RULE_LINE = /^HCF × LCM = (?:one|first) number × (?:other|second) number$/;

export function ruleFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string): LivingLesson<DigitScene> | null {
  if (!isGrade4Question(questionId)) return null;
  const answered = answeredAt(beats);
  if (answered < 0) return null;
  const said = beats.slice(0, answered + 1).map((b) => b.say).join(' ');
  if (!/\bH C F\b/.test(said) || !/\bL C M\b/.test(said)) return null;
  const writes = writesOf(beats).filter((w) => w.beat <= answered);
  const given = writesOf(beats).filter((w) => w.beat === 0).map((w) => w.text.trim()).join(' ');
  const hm = /\bHCF = (\d+)\b/.exec(given);
  const lm = /\bLCM = (\d+)\b/.exec(given);
  const am = /\bone number (?:is|=) (\d+)\b/i.exec(given);
  if (!hm || !lm || !am) return null;
  const [h, l, a] = [Number(hm[1]), Number(lm[1]), Number(am[1])];
  const ruleAt = writes.findIndex((w) => RULE_LINE.test(w.text.trim()));
  if (ruleAt < 0) return null;
  // The product of the HCF and the LCM, after the rule.
  let prodAt = -1;
  let lcmFirst = false;
  for (let i = ruleAt + 1; i < writes.length; i++) {
    const m = /^(\d+) × (\d+) = (\d+)$/.exec(writes[i].text.trim());
    if (!m) continue;
    const [x, y, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (p !== h * l || !((x === h && y === l) || (x === l && y === h))) return null;
    prodAt = i;
    lcmFirst = x === l && x !== h;
    break;
  }
  if (prodAt < 0) return null;
  const P = h * l;
  if (P % a !== 0) return null;
  const b = P / a;
  // It divides that product by the number it knows, by the beat where it answers.
  if (!writes.slice(prodAt + 1).some((w) => w.text.trim() === `${P} ÷ ${a} = ${b}`)) return null;
  const start = { beat: writes[prodAt].beat, op: writes[prodAt].op };
  if (answered <= start.beat) return null;
  const scene = buildDigitScene({ id: questionId, mode: 'rule', hcf: h, lcm: l, known: a, lcmFirst });
  if (!scene || !keyedIs(correctOptionText, scene.answer)) return null;
  if (digitProblems(scene).length > 0) return null;
  return assembleLesson(beats, scene, start);
}
