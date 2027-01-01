// Exam readiness: how much of the exam paper a child can already do, and the
// three topics that would move it most. Pure and deterministic: no database, no
// clock, no model. It only weighs numbers the app already counts.
//
// ── The model ────────────────────────────────────────────────────────────────
//
// Scope: the topics with an exam weight above 0 that have questions the child can
// practise. A topic with no questions is never in the figure and never
// recommended (the child could not act on it).
//
//   share_i  topic i's weight / the sum of the weights in scope (the shares add up to 1)
//   known_i  right answers / answers x min(1, answers / FULL_COUNT_ANSWERS)
//            (0 when not tried; one lucky answer counts for a tenth)
//   figure   floor(100 x sum of share_i x known_i), 0 to 100
//   gain_i   share_i x (1 - known_i): how much of the figure topic i can still add
//
// Next three: the topics in scope with the biggest gain (exam weight x gap), ties
// on the bigger share, then the node id, so the same numbers always give the
// same list. A topic already fully known has no gain and is never listed.
//
// Each topic's state uses the Progress page's bands (masteryBand), folded into
// three: Strong (Strong or Mastered), Getting there (Getting there or Keep
// practising), Not started.

import { masteryBand, type MasteryBandId } from '@/lib/masteryBand';
import { rightPct } from '@/lib/student/progressView';

/** Answers after which a topic counts in full. */
export const FULL_COUNT_ANSWERS = 10;

/** How many topics the "next" list holds at most. */
export const NEXT_TOPICS = 3;

export type ExamTopicState = 'strong' | 'getting_there' | 'not_started';

/** One topic going in. */
export interface ExamTopicInput {
  /** Topic-tree node id ("gr5_fractions"). */
  id: string;
  name: string;
  /** Answers counted for the topic (as the Progress page counts them) and the right ones. */
  attempted: number;
  correct: number;
  /** Exam weight, any scale (only the ratios matter). 0 or less: not an exam topic. */
  weight: number;
  /** False when the child's grade has no question to practise in this topic. */
  hasQuestions: boolean;
}

/** One topic coming out. */
export interface ExamTopic {
  id: string;
  name: string;
  attempted: number;
  correct: number;
  /** Right answers out of 100 (0 when not tried). */
  pct: number;
  state: ExamTopicState;
  /** Share of the exam weight in scope, 0-1. */
  share: number;
  /** How far the topic is "in the bag", 0-1. */
  known: number;
  /** share x (1 - known). */
  gain: number;
}

export interface ExamReadyResult {
  /** 0-100, whole number. 0 when nothing has been tried. */
  readiness: number;
  /** At least one answer in a topic in scope. */
  started: boolean;
  /** The topics in scope, heaviest first (ties by node id). */
  topics: ExamTopic[];
  counts: Record<ExamTopicState, number>;
  /** Up to NEXT_TOPICS topics to work on next, the one that helps most first. */
  next: ExamTopic[];
}

const STATE_OF_BAND: Record<MasteryBandId, ExamTopicState> = {
  mastered: 'strong',
  strong: 'strong',
  getting_there: 'getting_there',
  keep_practising: 'getting_there',
  not_started: 'not_started',
};

/** Equal within rounding noise (gains are products of fractions). */
const EPS = 1e-9;

function byId(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function wholeCount(n: number): number {
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** The state of one topic, in the Progress page's words folded into three. */
export function examTopicState(attempted: number, correct: number): ExamTopicState {
  const a = wholeCount(attempted);
  return STATE_OF_BAND[masteryBand(rightPct({ attempted: a, correct }), a).id];
}

export function computeExamReady(inputs: ReadonlyArray<ExamTopicInput>): ExamReadyResult {
  const scope = inputs.filter((t) => t.hasQuestions && Number.isFinite(t.weight) && t.weight > 0);
  let weightSum = 0;
  scope.forEach((t) => { weightSum += t.weight; });

  const topics: ExamTopic[] = scope.map((t) => {
    const attempted = wholeCount(t.attempted);
    const correct = Math.min(wholeCount(t.correct), attempted);
    const accuracy = attempted > 0 ? correct / attempted : 0;
    const known = accuracy * Math.min(1, attempted / FULL_COUNT_ANSWERS);
    const share = weightSum > 0 ? t.weight / weightSum : 0;
    return {
      id: t.id,
      name: t.name,
      attempted,
      correct,
      pct: rightPct({ attempted, correct }),
      state: examTopicState(attempted, correct),
      share,
      known,
      gain: share * (1 - known),
    };
  });
  topics.sort((a, b) => (Math.abs(a.share - b.share) > EPS ? b.share - a.share : byId(a, b)));

  let sum = 0;
  topics.forEach((t) => { sum += t.share * t.known; });
  // Floor, so the figure reads 100 only when every topic is fully known.
  const readiness = Math.max(0, Math.min(100, Math.floor(sum * 100 + EPS)));

  const counts: Record<ExamTopicState, number> = { strong: 0, getting_there: 0, not_started: 0 };
  topics.forEach((t) => { counts[t.state] += 1; });

  const next = topics
    .filter((t) => t.gain > EPS)
    .sort((a, b) => {
      if (Math.abs(a.gain - b.gain) > EPS) return b.gain - a.gain;
      if (Math.abs(a.share - b.share) > EPS) return b.share - a.share;
      return byId(a, b);
    })
    .slice(0, NEXT_TOPICS);

  return {
    readiness,
    started: topics.some((t) => t.attempted > 0),
    topics,
    counts,
    next,
  };
}

export type ReadinessBand = 'getting_started' | 'building_up' | 'on_track' | 'nearly_there' | 'exam_ready';

/** The bands, lowest first. */
export const READINESS_BANDS: ReadinessBand[] = ['getting_started', 'building_up', 'on_track', 'nearly_there', 'exam_ready'];

/** The band for a figure (0-100): under 40, 40-59, 60-74, 75-89, 90 and up. */
export function readinessBand(readiness: number): ReadinessBand {
  if (readiness >= 90) return 'exam_ready';
  if (readiness >= 75) return 'nearly_there';
  if (readiness >= 60) return 'on_track';
  if (readiness >= 40) return 'building_up';
  return 'getting_started';
}

/** Steps of a five-step meter for a band (1 to 5: a child who has started always sees one filled). */
export function readinessSteps(band: ReadinessBand): number {
  return READINESS_BANDS.indexOf(band) + 1;
}
