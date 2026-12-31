// A Living Maths scene that hands back to the lesson stops at a middle value: the
// lesson's own ending carries on to the keyed answer. Such a scene must never call
// its value "the answer" (found in review, Dec 2026: "That's our answer: 108 rupees"
// on a question whose answer is 50, with 108 among the choices).

import { describe, expect, it } from 'vitest';
import { livingLessonFor } from '@/lib/living/registry';
import { censusQuestions } from '../../../scripts/living/census';

/** Every line a scene says. */
function saysOf(o: unknown, out: string[], key = ''): string[] {
  if (typeof o === 'string') {
    if (key === 'say') out.push(o);
  } else if (Array.isArray(o)) {
    for (const x of o) saysOf(x, out, key);
  } else if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) saysOf(v, out, k);
  }
  return out;
}

const CALLS_IT_THE_ANSWER = /\b(the|our) answer\b/i;

describe('Living Maths: a scene that hands back never names its value the answer', () => {
  it('Grade 5, every served scene with a lesson ending after it', () => {
    const offenders: string[] = [];
    let handBacks = 0;
    for (const q of censusQuestions(5)) {
      if (!q.board || !q.beats) continue;
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed);
      if (!lesson || lesson.after.length === 0) continue;
      handBacks++;
      for (const say of saysOf(lesson.scene, [])) {
        if (CALLS_IT_THE_ANSWER.test(say)) offenders.push(`${q.id}: ${say}`);
      }
    }
    expect(handBacks).toBeGreaterThan(100);
    expect(offenders).toEqual([]);
  });

  it('Grade 4 with Grade 4 open (LIVING_GRADES=5,4), every served scene with a lesson ending after it', () => {
    const open = [4, 5];
    const offenders: string[] = [];
    let handBacks = 0;
    for (const q of censusQuestions(4, { grades: open })) {
      if (!q.board || !q.beats) continue;
      const lesson = livingLessonFor(q.node, q.id, q.beats, q.keyed, open);
      if (!lesson || lesson.after.length === 0) continue;
      handBacks++;
      for (const say of saysOf(lesson.scene, [])) {
        if (CALLS_IT_THE_ANSWER.test(say)) offenders.push(`${q.id}: ${say}`);
      }
    }
    expect(handBacks).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});
