// Sample children for the Home recommendation tests and the /dev Home story.
// Plain data, no database. Never used by the app itself.
//
// Each topic is given as the numbers the Brain Engine stores (answers counted,
// share right), when it was last practised (India-time days ago) and the latest
// answers newest first ("R" right, "W" a miss).

import { getTopicsForGrade } from '@/data/topicTree';
import { examWeightOf } from './examWeight';
import type { NodeSignal, RankInput } from './nextAction';

export interface SampleTopic {
  nodeId: string;
  attempts: number;
  accuracy: number;
  daysSince: number;
  /** Latest answers, newest first: "R" right, "W" a miss. At most 5 are read. */
  recent: string;
  /** Misses in the last 7 days. */
  misses7d?: number;
  /** A question missed in the last 3 days that has an "Explain it to me" lesson. */
  explainQuestionId?: string;
  /** India-time days ago that question was missed. */
  explainDaysAgo?: number;
}

export interface SampleChild {
  name: string;
  grade: number;
  /** Topics with answers; every other topic of the grade is not started. */
  topics: SampleTopic[];
  daysSinceLastMock: number | null;
}

/**
 * A Grade 5 child like the one on the owner's screen (Dec 2026), as the old
 * rules saw her: everything heavier than the basic operations already started,
 * Decimal Fractions tried once 14 days ago, a Square Numbers question missed
 * yesterday, Numbers & Place Value last practised 20 days ago, a practice test
 * two days ago. With the old rules this gave exactly the screen she saw:
 * "Look again at Square Numbers & Roots", then "Keep going with Decimal
 * Fractions", "Practice Multiplication & Division", "Explore Addition &
 * Subtraction", and the nudge "It's been a while since Numbers & Place Value".
 */
export const SIA_AS_SEEN: SampleChild = {
  name: 'Sia',
  grade: 5,
  daysSinceLastMock: 2,
  topics: [
    { nodeId: 'gr5_equations', attempts: 7, accuracy: 0.86, daysSince: 1, recent: 'RRRWR' },
    { nodeId: 'gr5_speed', attempts: 7, accuracy: 0.86, daysSince: 2, recent: 'RRRRW' },
    { nodeId: 'gr5_fractions', attempts: 7, accuracy: 0.57, daysSince: 3, recent: 'RWRWR', misses7d: 2 },
    { nodeId: 'gr5_decimals', attempts: 1, accuracy: 0, daysSince: 14, recent: 'W' },
    {
      nodeId: 'gr5_squares', attempts: 6, accuracy: 0.5, daysSince: 1, recent: 'WRWRW', misses7d: 2,
      explainQuestionId: 'Q_SAMPLE_SQUARES', explainDaysAgo: 1,
    },
    { nodeId: 'gr5_placevalue', attempts: 4, accuracy: 0.75, daysSince: 20, recent: 'RRWR' },
    { nodeId: 'gr5_divisibility', attempts: 4, accuracy: 0.5, daysSince: 0, recent: 'WRWR', misses7d: 2 },
    { nodeId: 'gr5_percentage', attempts: 6, accuracy: 0.67, daysSince: 5, recent: 'RWRRW', misses7d: 2 },
    { nodeId: 'gr5_area', attempts: 6, accuracy: 0.67, daysSince: 6, recent: 'RRWRW', misses7d: 2 },
    { nodeId: 'gr5_profitloss', attempts: 6, accuracy: 0.67, daysSince: 4, recent: 'RWRRW', misses7d: 2 },
    { nodeId: 'gr5_interest', attempts: 6, accuracy: 0.83, daysSince: 10, recent: 'RRRWR' },
    { nodeId: 'gr5_variation', attempts: 5, accuracy: 0.6, daysSince: 12, recent: 'RWRWR' },
    { nodeId: 'gr5_hcflcm', attempts: 6, accuracy: 0.67, daysSince: 3, recent: 'RRWRW', misses7d: 2 },
    { nodeId: 'gr5_algebra', attempts: 6, accuracy: 0.67, daysSince: 8, recent: 'RWRRW' },
    { nodeId: 'gr5_angles', attempts: 5, accuracy: 0.8, daysSince: 9, recent: 'RRRWR' },
    { nodeId: 'gr5_triangles', attempts: 4, accuracy: 0.75, daysSince: 11, recent: 'RRWR' },
    { nodeId: 'gr5_bodmas', attempts: 5, accuracy: 0.8, daysSince: 7, recent: 'RRRWR' },
    { nodeId: 'gr5_sequences', attempts: 5, accuracy: 0.6, daysSince: 11, recent: 'RWRWR' },
    { nodeId: 'gr5_integers', attempts: 4, accuracy: 0.75, daysSince: 13, recent: 'RRWR' },
  ],
};

/**
 * The Sia-like child the review asked for: strong on Equations and Speed,
 * middling on Fractions and Decimals, the easy operations topics not started,
 * and several heavy IPM topics not started either.
 */
export const SIA_LIKE: SampleChild = {
  name: 'Sia',
  grade: 5,
  daysSinceLastMock: 2,
  topics: [
    { nodeId: 'gr5_equations', attempts: 30, accuracy: 0.9, daysSince: 1, recent: 'RRRRR' },
    { nodeId: 'gr5_speed', attempts: 20, accuracy: 0.85, daysSince: 2, recent: 'RRRWR' },
    { nodeId: 'gr5_fractions', attempts: 25, accuracy: 0.56, daysSince: 3, recent: 'RWRWR', misses7d: 2 },
    { nodeId: 'gr5_decimals', attempts: 12, accuracy: 0.58, daysSince: 9, recent: 'WRWRW' },
    {
      nodeId: 'gr5_squares', attempts: 10, accuracy: 0.5, daysSince: 1, recent: 'WRWRW', misses7d: 2,
      explainQuestionId: 'Q_SAMPLE_SQUARES', explainDaysAgo: 1,
    },
    { nodeId: 'gr5_placevalue', attempts: 15, accuracy: 0.8, daysSince: 20, recent: 'RRRWR' },
    { nodeId: 'gr5_divisibility', attempts: 4, accuracy: 0.5, daysSince: 0, recent: 'WRWR', misses7d: 2 },
  ],
};

// ── Turning a sample into the next-action rules' input ───────────────────────


/** The day the samples are seen on (India time). */
export const SAMPLE_TODAY = '2026-12-31';

/** Per-node signals for a sample child, as `getNextActions` would build them. */
export function sampleSignals(child: SampleChild): NodeSignal[] {
  const byId: Record<string, SampleTopic> = {};
  for (const t of child.topics) byId[t.nodeId] = t;
  return getTopicsForGrade(child.grade).map((node) => {
    const t = byId[node.id];
    const recent = t ? t.recent.split('').slice(0, 5).map((c) => c === 'R') : [];
    const recentRight = recent.filter(Boolean).length;
    const signal: NodeSignal = {
      nodeId: node.id,
      name: node.name,
      dbTopicId: node.dbTopicId,
      examWeight: examWeightOf(node.id),
      extra: node.extra === true,
      attempts: t ? t.attempts : 0,
      accuracy: t ? t.accuracy : 0,
      // Roughly the engine's composite: accuracy, coverage, neutral speed, recency.
      mastery: t
        ? t.accuracy * 0.4 + Math.min(t.attempts / 10, 1) * 0.3 + 0.1 + Math.max(0, 1 - t.daysSince / 30) * 0.1
        : 0,
      daysSinceLastAttempt: t ? t.daysSince : null,
      recentResults: recent,
      misses7d: t && t.misses7d ? t.misses7d : 0,
      recentAttempts: t && t.daysSince < 7 ? recent.length : 0,
      recentCorrect: t && t.daysSince < 7 ? recentRight : 0,
      priorAttempts: 0,
      priorCorrect: 0,
    };
    if (node.subTopicKey) signal.subTopicKey = node.subTopicKey;
    if (t && t.explainQuestionId) {
      signal.explainQuestionId = t.explainQuestionId;
      if (t.explainDaysAgo !== undefined) signal.explainDaysAgo = t.explainDaysAgo;
    }
    return signal;
  });
}

/** The whole input of `rankNextActions` for a sample child (Home asks for 4). */
export function sampleRankInput(child: SampleChild, limit = 4): RankInput {
  let total = 0;
  for (const t of child.topics) total += t.attempts;
  return {
    today: SAMPLE_TODAY,
    nodes: sampleSignals(child),
    totalAttempts: total,
    lessonBest: {},
    contentDone: {},
    flashcardsDue: 0,
    daysSinceLastMock: child.daysSinceLastMock,
    daysUntilExam: null,
    mockInProgress: false,
    history: [],
    limit,
  };
}
