import { describe, it, expect } from 'vitest';
import { computeLadder, ladderTiers, startsAboveWarmup } from '../practice/ladder';
import type { LadderAttempt, LadderQuestionMeta } from '../practice/ladder';

// How fast the Mixed ladder gets a child to harder questions (owner complaint,
// Jan 2027: "the child has to go through all the easy questions before getting
// anything of any decent difficulty"). A deterministic simulation with no
// database: each turn works out the ladder from the answers so far, serves the
// first question of the group the ladder asks for (as the picker does, minus its
// random choice inside the group) and records the child's answer.
//
// Numbers before the "faster Mixed ladder" change (Warm-up needed 3; a strong
// start needed 5 earlier answers at 80%), from this same simulation run on the
// old src/lib/practice/ladder.ts (rel-4-1a):
//   new child, all right:                    Medium Q4, Hard Q7, Exam-style Q10
//   new child, about 70% right:              Medium Q5, Hard Q9, Exam-style Q13
//   3 earlier answers in the grade, all right: no strong start, so as a new child
//   first two right, then about 70%:         Medium Q5
// The numbers pinned below are after the change.

const GEN = 'variant_generator_phase1';

interface SimQuestion extends LadderQuestionMeta {
  id: string;
}

/** A topic with plenty of questions at each level and no past-paper questions (the last step is Exam-style). */
function topicPool(): SimQuestion[] {
  const out: SimQuestion[] = [];
  for (let i = 1; i <= 20; i++) {
    out.push({ id: 'e' + i, difficulty: 'Easy', source: GEN });
    out.push({ id: 'm' + i, difficulty: 'Medium', source: GEN });
    out.push({ id: 'h' + i, difficulty: 'Hard', source: GEN });
  }
  return out;
}

interface Reached {
  medium: number | null;
  hard: number | null;
  exam: number | null;
}

/** Question numbers (from 1) of the first Medium, first Hard and first question on the Exam step. */
function simulate(rightOnQuestion: (k: number) => boolean, startHigher: boolean): Reached {
  const pool = topicPool();
  const attempts: LadderAttempt[] = [];
  const seen = new Set<string>();
  const reached: Reached = { medium: null, hard: null, exam: null };
  for (let k = 1; k <= 60; k++) {
    const plan = computeLadder({ topicLabel: 'Topic', pool, attempts, startHigher });
    if (!plan || plan.info.complete) break;
    const tiers = ladderTiers(plan, pool.filter((q) => !seen.has(q.id)));
    if (tiers.length === 0) break;
    const q = tiers[0][0];
    if (q.difficulty === 'Medium' && reached.medium === null) reached.medium = k;
    if (q.difficulty === 'Hard' && reached.hard === null) reached.hard = k;
    if (plan.info.current === 3 && reached.exam === null) reached.exam = k;
    seen.add(q.id);
    attempts.push({ questionId: q.id, difficulty: q.difficulty, source: q.source, isCorrect: rightOnQuestion(k) });
  }
  return reached;
}

const allRight = () => true;
/** Seven in ten right: the 3rd, 6th and 9th of every ten are not. */
const seventyPercent = (k: number) => [3, 6, 9].indexOf(k % 10) === -1;

describe('how soon the Mixed ladder reaches harder questions', () => {
  it('a new child who gets everything right: Medium at Q3, Hard at Q6, Exam-style at Q9', () => {
    expect(simulate(allRight, startsAboveWarmup([], []))).toEqual({ medium: 3, hard: 6, exam: 9 });
  });

  it('a new child at about 70% right: Medium at Q3, Hard at Q8, Exam-style at Q12', () => {
    expect(simulate(seventyPercent, startsAboveWarmup([], []))).toEqual({ medium: 3, hard: 8, exam: 12 });
  });

  it('a child with three earlier answers in the grade, all right, starts on Build', () => {
    const strong = startsAboveWarmup([true, true, true], []);
    expect(strong).toBe(true);
    expect(simulate(allRight, strong)).toEqual({ medium: 1, hard: 4, exam: 7 });
    expect(simulate(seventyPercent, strong)).toEqual({ medium: 1, hard: 5, exam: 9 });
  });

  it('a child whose first two answers are right skips the rest of Warm-up', () => {
    const rightThenMixed = (k: number) => k <= 2 || seventyPercent(k);
    expect(simulate(rightThenMixed, false).medium).toBe(3);
  });

  it('a child who misses the first two still meets Medium once two Warm-up answers are right', () => {
    const slowStart = (k: number) => k > 2;
    expect(simulate(slowStart, false)).toEqual({ medium: 5, hard: 8, exam: 11 });
  });
});
