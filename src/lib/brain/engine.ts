import { MS_PER_DAY } from '@/lib/timeConstants';
import { prisma } from '@/lib/db';
import { TOPIC_TREE, getTopicsForGrade, isExtraTopicId } from '@/data/topicTree';
import { parseStringArray } from '@/lib/jsonFields';
import { computeStreak, nodeIdForQuestion } from '@/lib/sharedUtils';
import { loadStreakAttempts } from '@/lib/student/streakData';
import { practiceUrlForNode, practiceUrlForNodeId } from './practiceUrl';
import { TIMED_SET_TYPE } from '@/lib/timedSet';
import {
  buildNudges,
  findAccuracyDropNodeIds,
  speedScore,
  streakBeforeToday,
} from './rules';
import { pickReviewTopics, pickTopics, scoreTopics, topicFactsFromAnswers, withDistinctReasons } from './topicScore';
import type { ScoredTopic, TopicFacts, TopicState } from './topicScore';

// ── Shared Types ──────────────────────────────────────────────────────────────

export type TopicStatus = 'mastered' | 'strong' | 'developing' | 'weak' | 'not_started';

export interface TopicMasteryEntry {
  topicId: string;
  topicName: string;
  emoji: string;
  mastery: number;       // 0–1 composite
  accuracy: number;      // correct / attempted
  speed: number;         // 1 - (avgMs / 90000), clamped 0–1
  coverage: number;      // uniqueQsSeen / min(totalQs, 10), clamped 0–1
  recency: number;       // 1 = practiced today; decays to 0 at 30 days
  attemptsCount: number;
  status: TopicStatus;
}

export interface ExamReadinessResult {
  score: number;
  predictedMin: number;
  predictedMax: number;
  daysUntilExam: number | null;
  trend: 'improving' | 'stable' | 'declining';
  components: {
    avgMastery: number;
    syllabusCoverage: number;
    mockPerformance: number;
    consistency: number;
  };
}

export interface TopicPriority {
  topicId: string;
  topicName: string;
  emoji: string;
  priority: number;
  reason: string;
  dbTopicId: string;
  /**
   * The link that practises exactly this node (with `?subTopic=` for keyed
   * grades). Absent on rows stored before it was added: fall back to
   * `practiceUrlForNodeId(topicId)`.
   */
  practiceUrl?: string;
  /** ISO time of the latest answer on this node; null when never practised. Absent on older rows. */
  lastPractisedAt?: string | null;
  /** "new" (never tried), "practising" or "strong". Absent on older rows. */
  state?: TopicState;
}

export interface DailyPlanItem {
  id: string;
  action: string;
  type: 'practice' | 'flashcards' | 'mock' | 'explore';
  targetUrl: string;
  reason: string;
  estimatedMins: number;
  done: boolean;
  /** The topic-tree node this item is about, when it is about one. Absent on older stored rows. */
  topicId?: string;
}

/** What a nudge is about. The order they win in is `NUDGE_PRIORITY` in `./rules`. */
export type NudgeKind =
  | 'streak_milestone'
  | 'streak_keep'
  | 'accuracy_drop'
  | 'exam_mock'
  | 'idle_topic'
  | 'explore_topic'
  | 'weekend_mock';

export interface Nudge {
  id: string;
  message: string;
  sparkyEmotion: 'happy' | 'thinking' | 'encouraging' | 'celebrating';
  actionUrl: string;
  actionLabel: string;
  priority: number;
  /** Absent on rows stored before kinds existed; those are never shown. */
  kind?: NudgeKind;
  /** ISO time after which the nudge is out of date and is not shown. */
  expiresAt?: string;
  /** The topic-tree node a topic nudge is about, so Home can avoid saying it twice. */
  topicId?: string;
}

// ── StudentRecord: passed from recompute to avoid redundant DB fetches ────────

interface StudentRecord {
  grade: number;
  examDate: Date | null;
  focusTopics: string;
  /** Not read: this column is never updated. The streak comes from `computeStreak`. */
  currentStreak?: number;
}

/**
 * How many of the child's latest answers the engine reads. 200 was too few
 * for a keyed grade: Grade 5 has 21 sub-topics, so about ten answers each
 * filled the window and a topic practised a fortnight ago fell out of it and
 * showed as "not started" again. Recency already fades to 0 over 30 days, so
 * 1,000 slim rows comfortably cover a busy month.
 */
const MASTERY_ATTEMPT_WINDOW = 1000;

/** Fewest answers on a topic before it can be called "strong" / "mastered". */
export const STRONG_MIN_ATTEMPTS = 5;
export const MASTERED_MIN_ATTEMPTS = 8;

// ── Helpers ───────────────────────────────────────────────────────────────────

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function mean(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

// ── a) computeTopicMastery ────────────────────────────────────────────────────

/** One answer as the engine reads it (newest first). */
export interface GradeAnswer {
  questionId: string;
  isCorrect: boolean;
  timeTakenMs: number;
  createdAt: Date;
  question: { topicId: string; subTopic: string | null; nodeId?: string | null };
}

/**
 * The child's latest answers in this grade's topics, newest first, at most
 * MASTERY_ATTEMPT_WINDOW. Mastery and the topic score both read this one list.
 */
export async function loadGradeAnswers(studentId: string, grade: number): Promise<GradeAnswer[]> {
  const topics = getTopicsForGrade(grade);
  // Only this grade's questions count towards its nodes, so only those are read.
  const gradeDbTopicIds: string[] = [];
  for (const node of topics) {
    if (gradeDbTopicIds.indexOf(node.dbTopicId) === -1) gradeDbTopicIds.push(node.dbTopicId);
  }
  return prisma.attempt.findMany({
    where: { studentId, question: { topicId: { in: gradeDbTopicIds } } },
    select: {
      questionId: true,
      isCorrect: true,
      timeTakenMs: true,
      createdAt: true,
      question: { select: { topicId: true, subTopic: true, nodeId: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: MASTERY_ATTEMPT_WINDOW,
  });
}

export async function computeTopicMastery(
  studentId: string,
  student?: StudentRecord,
  answers?: GradeAnswer[],
): Promise<TopicMasteryEntry[]> {
  // If student record not provided, fetch it (for standalone calls)
  const resolvedStudent = student ?? await prisma.student.findUnique({
    where: { id: studentId },
    select: { grade: true, focusTopics: true },
  });
  if (!resolvedStudent) return [];

  const grade = resolvedStudent.grade ?? 4;
  const topics = getTopicsForGrade(grade);

  const allAttempts = answers ?? await loadGradeAnswers(studentId, grade);

  const entries: TopicMasteryEntry[] = [];
  // Each answer counts under exactly one node (its question's own node first).
  const nodeOf = allAttempts.map((a) => nodeIdForQuestion(a.question, topics));

  for (const node of topics) {
    const topicAttempts = allAttempts.filter((_, i) => nodeOf[i] === node.id);

    const count = topicAttempts.length;
    const correctCount = topicAttempts.filter((a) => a.isCorrect).length;
    const accuracy = count > 0 ? correctCount / count : 0;

    const uniqueQs = new Set(topicAttempts.map((a) => a.questionId)).size;
    const coverage = clamp(uniqueQs / 10, 0, 1);

    // Real time per question once the practice page sends it. Old rows hold 0,
    // which means "not recorded": they are left out, never read as "instant".
    const speed = speedScore(topicAttempts.map((a) => a.timeTakenMs));

    let recency = 0;
    if (count > 0 && topicAttempts[0]) {
      const daysSinceLast = (Date.now() - new Date(topicAttempts[0].createdAt).getTime()) / MS_PER_DAY;
      recency = Math.max(0, 1 - daysSinceLast / 30);
    }

    const mastery = accuracy * 0.4 + coverage * 0.3 + speed * 0.2 + recency * 0.1;

    // One quick right answer already scores about 0.7 (accuracy 1, recency 1), so
    // "strong" and "mastered" also need enough answers to mean something.
    let status: TopicStatus;
    if (mastery >= 0.8 && count >= MASTERED_MIN_ATTEMPTS) status = 'mastered';
    else if (mastery >= 0.6 && count >= STRONG_MIN_ATTEMPTS) status = 'strong';
    else if (mastery >= 0.35) status = 'developing';
    else if (count > 0) status = 'weak';
    else status = 'not_started';

    entries.push({
      topicId:      node.id,
      topicName:    node.name,
      emoji:        node.emoji,
      mastery,
      accuracy,
      speed,
      coverage,
      recency,
      attemptsCount: count,
      status,
    });
  }

  return entries.sort((a, b) => a.mastery - b.mastery);
}

// ── b) computeExamReadiness ───────────────────────────────────────────────────

export async function computeExamReadiness(
  studentId: string,
  student?: StudentRecord,
  masteries?: TopicMasteryEntry[],
): Promise<ExamReadinessResult> {
  // If student record not provided, fetch it (for standalone calls)
  const resolvedStudent = student ?? await prisma.student.findUnique({
    where: { id: studentId },
    select: { grade: true, examDate: true },
  });

  // Extra-practice topics are not on the real paper: they neither raise nor
  // lower exam readiness (average mastery, share of the syllabus covered).
  const m = examTopicEntries(masteries ?? (await computeTopicMastery(studentId)));
  if (!m.length) {
    return {
      score: 0, predictedMin: 0, predictedMax: 4, daysUntilExam: null,
      trend: 'stable',
      components: { avgMastery: 0, syllabusCoverage: 0, mockPerformance: 0, consistency: 0 },
    };
  }

  const avgMastery = mean(m.map((t) => t.mastery));
  const syllabusCoverage = m.filter((t) => t.attemptsCount >= 5).length / m.length;

  // Collapse 3 separate attempt queries into one parallel pair
  const twoWeeksAgo = new Date(Date.now() - 14 * MS_PER_DAY);
  const oneWeekAgo  = new Date(Date.now() - 7  * MS_PER_DAY);

  const [recentMocks, twoWeekAttempts] = await Promise.all([
    // Whole papers only: a timed set on one topic (src/lib/timedSet.ts) is not a mock.
    prisma.mockTest.findMany({
      where: { studentId, status: 'completed', type: { not: TIMED_SET_TYPE } },
      orderBy: { completedAt: 'desc' },
      take: 5,
      select: { score: true, totalQuestions: true },
    }),
    prisma.attempt.findMany({
      where: { studentId, createdAt: { gte: twoWeeksAgo } },
      select: { isCorrect: true, createdAt: true },
    }),
  ]);

  // Partition in JS: avoids two extra round-trips
  const recentWeekAttempts = twoWeekAttempts.filter(
    (a) => new Date(a.createdAt) >= oneWeekAgo,
  );
  const priorWeekAttempts = twoWeekAttempts.filter(
    (a) => new Date(a.createdAt) < oneWeekAgo,
  );
  const activeDays = new Set(
    twoWeekAttempts.map((a) => new Date(a.createdAt).toDateString()),
  ).size;

  const mockPerformance = recentMocks.length > 0
    ? mean(recentMocks.map((t) => (t.score ?? 0) / Math.max(t.totalQuestions, 1)))
    : 0;

  const consistency = clamp(activeDays / 14, 0, 1);

  const rawScore = avgMastery * 0.35 + syllabusCoverage * 0.25 + mockPerformance * 0.25 + consistency * 0.15;
  const score = Math.round(rawScore * 100);

  const predicted = rawScore * 40;
  const predictedMin = Math.max(0, Math.round(predicted - 4));
  const predictedMax = Math.min(40, Math.round(predicted + 4));

  // Trend: compare recent week vs prior week accuracy (partitioned from the single query above)
  const recentAcc = recentWeekAttempts.length > 0
    ? recentWeekAttempts.filter((a) => a.isCorrect).length / recentWeekAttempts.length
    : null;
  const priorAcc = priorWeekAttempts.length > 0
    ? priorWeekAttempts.filter((a) => a.isCorrect).length / priorWeekAttempts.length
    : null;

  let trend: 'improving' | 'stable' | 'declining' = 'stable';
  if (recentAcc !== null && priorAcc !== null) {
    const diff = recentAcc - priorAcc;
    if (diff > 0.05) trend = 'improving';
    else if (diff < -0.05) trend = 'declining';
  }

  const examDate = resolvedStudent?.examDate;
  const daysUntilExam = examDate
    ? Math.ceil((new Date(examDate).getTime() - Date.now()) / MS_PER_DAY)
    : null;

  return {
    score, predictedMin, predictedMax, daysUntilExam, trend,
    components: { avgMastery, syllabusCoverage, mockPerformance, consistency },
  };
}

// ── c) computeTopicPriorities ─────────────────────────────────────────────────

/**
 * Facts for the topic score (src/lib/brain/topicScore.ts) for this child's grade,
 * from the given answers or, when none are given, from a fresh read.
 */
export async function loadTopicFacts(
  studentId: string,
  student: Pick<StudentRecord, 'grade' | 'focusTopics'> | null | undefined,
  answers?: GradeAnswer[],
  now: Date = new Date(),
): Promise<TopicFacts[]> {
  const grade = student?.grade ?? 4;
  const list = answers ?? await loadGradeAnswers(studentId, grade);
  const facts = topicFactsFromAnswers(getTopicsForGrade(grade), list, now);
  const focus = parseStringArray(student?.focusTopics);
  for (const f of facts) if (focus.indexOf(f.nodeId) !== -1) f.focus = true;
  return facts;
}

/**
 * Every topic of the grade, best next step first, by the one topic score
 * (exam weight, need, days since last practised, readiness). `reason` is the
 * score's own sentence, built from the numbers, so it is true by construction.
 */
export async function computeTopicPriorities(
  studentId: string,
  student?: StudentRecord,
  _masteries?: TopicMasteryEntry[],
  facts?: TopicFacts[],
): Promise<TopicPriority[]> {
  // If student record not provided, fetch it (for standalone calls)
  const resolvedStudent = student ?? await prisma.student.findUnique({
    where: { id: studentId },
    select: { grade: true, focusTopics: true },
  });
  const f = facts ?? await loadTopicFacts(studentId, resolvedStudent);
  return prioritiesFromScores(scoreTopics(f), f);
}

/** Scored topics → the stored priority rows (pure). */
export function prioritiesFromScores(scored: ScoredTopic[], facts: TopicFacts[]): TopicPriority[] {
  const lastAt: Record<string, string> = {};
  for (const f of facts) if (f.lastAt) lastAt[f.nodeId] = f.lastAt;
  // No reason repeated word for word down the list.
  return withDistinctReasons(scored).map((t) => {
    const node = TOPIC_TREE.find((n) => n.id === t.nodeId);
    return {
      topicId:   t.nodeId,
      topicName: t.name,
      emoji:     node?.emoji ?? '',
      priority:  t.score,
      reason:    t.reason,
      dbTopicId: node?.dbTopicId ?? t.nodeId,
      practiceUrl: node ? practiceUrlForNode(node) : '/chapters',
      lastPractisedAt: lastAt[t.nodeId] ?? null,
      state: t.state,
    };
  });
}

/** The entries of exam topics only: extra-practice topics (topicTree `extra`) are left out. */
export function examTopicEntries<T extends { topicId: string }>(entries: T[]): T[] {
  return entries.filter((e) => !isExtraTopicId(e.topicId));
}

/**
 * Highest priority first, with every exam topic ahead of every extra-practice
 * topic: an extra topic is offered only once no exam topic is left to offer.
 * (With examWeight 0 alone, an untouched extra topic would still outrank an
 * exam topic the child has started, because the gap counts for more.)
 */
export function orderPriorities<T extends { topicId: string; priority: number }>(priorities: T[]): T[] {
  return priorities.slice().sort((a, b) => {
    const aExtra = isExtraTopicId(a.topicId);
    const bExtra = isExtraTopicId(b.topicId);
    if (aExtra !== bExtra) return aExtra ? 1 : -1;
    return b.priority - a.priority;
  });
}

// ── d) generateDailyPlan ──────────────────────────────────────────────────────

/** A plan row's title: what the topic is for this child. */
function planTitle(t: ScoredTopic): string {
  if (t.state === 'new') return `Start ${t.name}`;
  if (t.state === 'strong') return `Keep ${t.name} fresh`;
  return `Practise ${t.name}`;
}

/**
 * Today's plan: the three best topics by the topic score (at most FAMILY_CAP of
 * one family), with a practice test after the first two when one is due.
 * Home shows these rows only when the next-action list has fewer than it can hold.
 */
export async function generateDailyPlan(
  studentId: string,
  student?: StudentRecord,
  _masteries?: TopicMasteryEntry[],
  facts?: TopicFacts[],
): Promise<DailyPlanItem[]> {
  const f = facts ?? await loadTopicFacts(studentId, student ?? await prisma.student.findUnique({
    where: { id: studentId },
    select: { grade: true, focusTopics: true },
  }));
  // No reason repeated word for word in the plan.
  const picks = withDistinctReasons(pickTopics(scoreTopics(f), 3));
  const items: DailyPlanItem[] = [];
  const minutes = [12, 8, 8];

  function topicItem(i: number): void {
    const t = picks[i];
    if (!t) return;
    items.push({
      id: `plan_${i}`,
      action: planTitle(t),
      type: t.state === 'new' ? 'explore' : 'practice',
      targetUrl: practiceUrlForNodeId(t.nodeId) ?? '/chapters',
      reason: t.reason,
      estimatedMins: minutes[i],
      done: false,
      topicId: t.nodeId,
    });
  }

  topicItem(0);
  topicItem(1);

  // Mock test check
  // A timed set on one topic does not count as the practice test this suggests.
  const latestMock = await prisma.mockTest.findFirst({
    where: { studentId, type: { not: TIMED_SET_TYPE } },
    orderBy: { startedAt: 'desc' },
    select: { startedAt: true },
  });
  const daysSinceMock = latestMock
    ? (Date.now() - new Date(latestMock.startedAt).getTime()) / MS_PER_DAY
    : Infinity;

  // A practice test is only suggested once the child has answered something:
  // a brand-new child is not sent to a 20-minute test on day one.
  let hasPractised = false;
  for (let i = 0; i < f.length; i++) {
    if (f[i].attempts > 0) { hasPractised = true; break; }
  }

  if (daysSinceMock > 7 && hasPractised) {
    items.push({
      id: 'plan_mock',
      action: 'Quick Mock Test',
      type: 'mock',
      targetUrl: '/test',
      reason: daysSinceMock === Infinity
        ? 'You have not tried a practice test yet.'
        : `Your last practice test was ${Math.floor(daysSinceMock)} days ago.`,
      estimatedMins: 20,
      done: false,
    });
  }

  topicItem(2);

  return items.slice(0, 5);
}

// ── e) generateNudges ─────────────────────────────────────────────────────────

export async function generateNudges(
  studentId: string,
  student?: StudentRecord,
  masteries?: TopicMasteryEntry[],
  facts?: TopicFacts[],
): Promise<Nudge[]> {
  // If student record not provided, fetch it (for standalone calls)
  const resolvedStudent = student ?? await prisma.student.findUnique({
    where: { id: studentId },
    select: { grade: true, examDate: true, focusTopics: true },
  });

  const m = masteries ?? (await computeTopicMastery(studentId));
  const now = new Date();
  const scored = scoreTopics(facts ?? await loadTopicFacts(studentId, resolvedStudent, undefined, now));

  const nodes = getTopicsForGrade(resolvedStudent?.grade ?? 4);
  const dbTopicIds: string[] = [];
  for (const node of nodes) {
    if (dbTopicIds.indexOf(node.dbTopicId) === -1) dbTopicIds.push(node.dbTopicId);
  }

  const [streakAttempts, twoWeekAttempts, latestMock] = await Promise.all([
    // Days practised, for the streak. `Student.currentStreak` is never
    // updated, so the streak is worked out from the attempts themselves, from
    // the same query as Home, Progress and Profile (`loadStreakAttempts`).
    loadStreakAttempts(studentId, now),
    // The last fortnight in this grade's topics, WITH the sub-topic, so a
    // drop in accuracy is found per node and not for the whole grade.
    prisma.attempt.findMany({
      where: {
        studentId,
        createdAt: { gte: new Date(now.getTime() - 14 * MS_PER_DAY) },
        question: { topicId: { in: dbTopicIds } },
      },
      select: {
        isCorrect: true,
        createdAt: true,
        question: { select: { topicId: true, subTopic: true, nodeId: true } },
      },
    }),
    // A timed set on one topic does not count as a mock here (mockIsDue in rules.ts).
    prisma.mockTest.findFirst({
      where: { studentId, type: { not: TIMED_SET_TYPE } },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    }),
  ]);

  const examDate = resolvedStudent?.examDate;
  const daysUntilExam = examDate
    ? Math.ceil((new Date(examDate).getTime() - now.getTime()) / MS_PER_DAY)
    : null;
  const daysSinceMock = latestMock
    ? (now.getTime() - new Date(latestMock.startedAt).getTime()) / MS_PER_DAY
    : null;

  // `computeStreak` keeps yesterday's run alive until today's first answer. The
  // nudge rules need to know whether the child HAS practised today: only then
  // is the run one day longer than the run that ended yesterday.
  const runBeforeToday = streakBeforeToday(streakAttempts, now);
  const runNow = computeStreak(streakAttempts, false, now);
  const streakToday = runNow > runBeforeToday ? runNow : 0;

  // All wording, conditions and the order nudges win in live in ./rules (pure, unit-tested).
  return buildNudges({
    now,
    masteries: m,
    topPriorityNodeId: scored[0]?.nodeId ?? null,
    streakToday,
    streakBeforeToday: runBeforeToday,
    accuracyDropNodeIds: findAccuracyDropNodeIds(nodes, twoWeekAttempts, now),
    daysUntilExam,
    daysSinceMock,
    reviewTopics: pickReviewTopics(scored).map((t) => ({
      nodeId: t.nodeId,
      name: t.name,
      daysSince: t.daysSince ?? 0,
    })),
  });
}
