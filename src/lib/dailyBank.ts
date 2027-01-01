// The Daily Challenge for the grades whose challenge is built from the question
// bank (Grades 3, 4 and 5): today's planned ids (src/lib/dailyPlan.ts) resolved
// against the database.
//
// Every question's text, options, key, hints and steps come from the `Question`
// row, the same row practice serves (the bank sync keeps it equal to
// data/bank). A planned question that cannot be served today (retired, empty,
// a source the mock tests leave out, or missing) is skipped and the next
// reserve takes its place. With too few left, the day rests: the child is told
// to come back tomorrow, and nothing is marked.
//
// Server only (reads the database).

import { prisma, USABLE_QUESTION_FILTER } from '@/lib/db';
import { mockSourceWhere } from '@/lib/mockTest';
import { parseUnknownArray } from '@/lib/jsonFields';
import { logInfo } from '@/lib/logger';
import { indiaDayOfYear } from '@/lib/dailyChallenge';
import {
  DAILY_MIN_QUESTIONS,
  DAILY_QUESTIONS,
  bankChallengeId,
  chooseServable,
  dailyPlanIds,
  isBankDailyGrade,
} from '@/lib/dailyPlan';
import type { ChallengeQuestion } from '@/lib/challenge-selector';

const DAILY_ROW_SELECT = {
  id: true,
  nodeId: true,
  subTopic: true,
  difficulty: true,
  questionText: true,
  questionLatex: true,
  option1: true,
  option2: true,
  option3: true,
  option4: true,
  correctAnswer: true,
  hint1: true,
  hint2: true,
  hint3: true,
  stepByStep: true,
  misconceptionA: true,
  misconceptionB: true,
  misconceptionC: true,
  misconceptionD: true,
} as const;

export interface DailyRow {
  id: string;
  nodeId: string | null;
  subTopic: string;
  difficulty: string;
  questionText: string;
  questionLatex: string;
  option1: string;
  option2: string;
  option3: string;
  option4: string;
  correctAnswer: string;
  hint1: string;
  hint2: string;
  hint3: string;
  stepByStep: string;
  misconceptionA: string;
  misconceptionB: string;
  misconceptionC: string;
  misconceptionD: string;
}

export type BankDailyLoad =
  /** Today's questions, in order, as the database holds them. */
  | { kind: 'ok'; dayOfYear: number; challengeId: string; rows: DailyRow[] }
  /** Too few of today's questions can be served: come back tomorrow. */
  | { kind: 'rest'; dayOfYear: number };

const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * Today's (India-time) bank challenge for a grade, or null when the grade's
 * Daily Challenge is not built from the bank.
 */
export async function loadBankDaily(grade: number, now: Date): Promise<BankDailyLoad | null> {
  if (!isBankDailyGrade(grade)) return null;
  const dayOfYear = indiaDayOfYear(now);
  const planned = dailyPlanIds(grade, dayOfYear);
  if (!planned || planned.length === 0) return { kind: 'rest', dayOfYear };

  const found = (await prisma.question.findMany({
    where: { id: { in: planned }, ...USABLE_QUESTION_FILTER, ...mockSourceWhere() },
    select: DAILY_ROW_SELECT,
  })) as DailyRow[];

  const servable = new Map<string, DailyRow>();
  for (let i = 0; i < found.length; i++) {
    // Belt and braces: the key must be a letter the marking understands.
    if (LETTERS.indexOf(found[i].correctAnswer) !== -1) servable.set(found[i].id, found[i]);
  }
  const rows = chooseServable(planned, servable, DAILY_QUESTIONS);

  const primaries = planned.slice(0, DAILY_QUESTIONS);
  let missing = 0;
  for (let i = 0; i < primaries.length; i++) if (!servable.has(primaries[i])) missing++;
  if (missing > 0) {
    logInfo('[daily-challenge] planned questions not servable', {
      grade,
      dayOfYear,
      missing,
      served: rows.length,
    });
  }

  if (rows.length < DAILY_MIN_QUESTIONS) return { kind: 'rest', dayOfYear };
  return {
    kind: 'ok',
    dayOfYear,
    challengeId: bankChallengeId(grade, dayOfYear, rows.map((r) => r.id)),
    rows,
  };
}

/** The server's answer key for the served rows, in order (for the marking). */
export function bankAnswerKey(rows: ReadonlyArray<DailyRow>): Array<{ correctAnswer: string }> {
  return rows.map((r) => ({ correctAnswer: r.correctAnswer }));
}

type WithVisual = typeof import('@/lib/figures/lookup').withVisual;

/**
 * The served rows in the Daily Challenge screen's shape, with the same content
 * fixes, figure and narration practice adds (`withVisual`). The key is included
 * for the instant "got it / not quite" on screen, as in practice; the finish is
 * marked again on the server against the database.
 */
export function toChallengeQuestions(rows: ReadonlyArray<DailyRow>, withVisual: WithVisual): ChallengeQuestion[] {
  const out: ChallengeQuestion[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const served = withVisual({ ...r, stepByStep: parseUnknownArray(r.stepByStep, r.id) }, { withSolution: true });
    const steps: ChallengeQuestion['stepByStep'] = [];
    const rawSteps = Array.isArray(served.stepByStep) ? served.stepByStep : [];
    for (let s = 0; s < rawSteps.length; s++) {
      const step = rawSteps[s] as { step?: unknown; text?: unknown; latex?: unknown } | null;
      if (!step || typeof step !== 'object') continue;
      steps.push({
        step: typeof step.step === 'number' ? step.step : s + 1,
        text: typeof step.text === 'string' ? step.text : '',
        latex: typeof step.latex === 'string' ? step.latex : undefined,
      });
    }
    const hints: string[] = [];
    if (served.hint1) hints.push(served.hint1);
    if (served.hint2) hints.push(served.hint2);
    if (served.hint3) hints.push(served.hint3);

    const q: ChallengeQuestion = {
      questionNumber: i + 1,
      sourceId: r.id,
      questionText: served.questionText,
      questionLatex: served.questionLatex,
      options: [
        { id: 'A', text: served.option1 },
        { id: 'B', text: served.option2 },
        { id: 'C', text: served.option3 },
        { id: 'D', text: served.option4 },
      ],
      correctAnswer: r.correctAnswer,
      hints,
      stepByStep: steps,
      topicBucket: r.nodeId || r.subTopic || '',
      difficulty: r.difficulty,
      // The note for each wrong choice, as practice sends it; the screen shows one only
      // when the kind-note gate lets it through (src/lib/kindNote.ts optionNote).
      misconceptions: { A: r.misconceptionA, B: r.misconceptionB, C: r.misconceptionC, D: r.misconceptionD },
    };
    if (served.visual) q.visual = served.visual;
    if (served.speech) q.speech = served.speech;
    if (served.voiceSigs) q.voiceSigs = served.voiceSigs;
    out.push(q);
  }
  return out;
}
