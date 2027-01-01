// The exam-readiness view as the screens receive it: the child's card on
// Progress (from GET /api/dashboard) and the parent's section of the report
// (GET /api/parent/report/[studentId]). Worked out on the server inside those
// existing reads; no route of its own, nothing stored, no schema change.
//
// Pure, no server imports: the server hands in the rows and the set of topics
// that have questions (./load.ts reads that set), and the dev story pages can
// build the same view from sample rows.
//
// Weights: the exam weight Home ranks its recommendations by
// (examWeightTable in src/lib/brain/examWeight.ts: the owner's tiers over the
// past-paper and syllabus shares, every exam topic of the grade, adding up to 1),
// so "Next up" on Home and the list here weigh topics the same way.

import { examWeightOf } from '@/lib/brain/examWeight';
import {
  computeExamReady,
  readinessBand,
  readinessSteps,
  type ExamTopicState,
  type ReadinessBand,
} from './model';

/** The grades that get the view (Grade 5 first). */
export const EXAM_READY_GRADES: readonly number[] = [5];

/**
 * `EXAM_READY`: default ON. Off only for `off`, `false`, `0` or `no` (any case,
 * spaces ignored): the card on Progress and the section of the parent's report
 * are then left out. A Vercel setting, read on the server only.
 */
export function isExamReadyOn(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.EXAM_READY;
  if (v === undefined) return true;
  const w = v.trim().toLowerCase();
  return !(w === 'off' || w === 'false' || w === '0' || w === 'no');
}

/** True when a child of this grade gets the view (and the switch is on). */
export function examReadyOffered(grade: number, env: Record<string, string | undefined> = process.env): boolean {
  return EXAM_READY_GRADES.indexOf(grade) !== -1 && isExamReadyOn(env);
}

/** One topic, as the screens show it. */
export interface ExamReadyTopic {
  /** Topic-tree node id. */
  id: string;
  name: string;
  /** The topic page. */
  href: string;
  attempted: number;
  correct: number;
  /** Right answers out of 100. */
  pct: number;
  state: ExamTopicState;
  /** Share of the paper, 0-1. */
  share: number;
}

export type ExamReadyView =
  | {
    status: 'ready';
    /** 0-100. Shown to the parent only; the child sees the band. */
    readiness: number;
    band: ReadinessBand;
    /** Filled steps of a five-step meter (1-5). */
    steps: number;
    /** At least one answer in an exam topic. */
    started: boolean;
    /** Exam topics in scope (with questions). */
    total: number;
    counts: Record<ExamTopicState, number>;
    /** The Strong topics, heaviest first. */
    strong: ExamReadyTopic[];
    /** Up to three topics to work on next, the one that helps most first. */
    next: ExamReadyTopic[];
  }
  /** A read the view needs failed: the screens say so kindly (never "no data"). */
  | { status: 'unavailable' };

function topicView(t: { id: string; name: string; attempted: number; correct: number; pct: number; state: ExamTopicState; share: number }): ExamReadyTopic {
  return {
    id: t.id,
    name: t.name,
    href: `/topic/${encodeURIComponent(t.id)}`,
    attempted: t.attempted,
    correct: t.correct,
    pct: t.pct,
    state: t.state,
    share: t.share,
  };
}

/**
 * The view for one child. `rows` are the Progress page's per-topic rows
 * (nodeTopicRows: topic-tree node ids with answers counted from the Attempt
 * rows); `withQuestions` the node ids that have questions to practise, or null
 * when that could not be read. Null when the grade has no exam topics with
 * questions (nothing to show).
 */
export function buildExamReadyView(
  rows: ReadonlyArray<{ id: string; name: string; attempted: number; correct: number }> | null | undefined,
  withQuestions: ReadonlySet<string> | null,
): ExamReadyView | null {
  if (!rows || rows.length === 0) return null;
  if (!withQuestions) return { status: 'unavailable' };

  const result = computeExamReady(rows.map((r) => ({
    id: r.id,
    name: r.name,
    attempted: r.attempted,
    correct: r.correct,
    weight: examWeightOf(r.id),
    hasQuestions: withQuestions.has(r.id),
  })));
  if (result.topics.length === 0) return null;

  const band = readinessBand(result.readiness);
  return {
    status: 'ready',
    readiness: result.readiness,
    band,
    steps: readinessSteps(band),
    started: result.started,
    total: result.topics.length,
    counts: result.counts,
    strong: result.topics.filter((t) => t.state === 'strong').map(topicView),
    next: result.next.map(topicView),
  };
}

/** Reads an `examReady` field from an API reply: a view, or null for anything else. */
export function examReadyFrom(value: unknown): ExamReadyView | null {
  if (!value || typeof value !== 'object') return null;
  const status = (value as { status?: unknown }).status;
  if (status === 'unavailable') return { status: 'unavailable' };
  if (status !== 'ready') return null;
  const v = value as Partial<Extract<ExamReadyView, { status: 'ready' }>>;
  if (typeof v.readiness !== 'number' || !Array.isArray(v.next) || !Array.isArray(v.strong) || !v.counts || !v.band) return null;
  return value as ExamReadyView;
}
