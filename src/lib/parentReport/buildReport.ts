// The parent's progress report for one child, worked out from rows already in
// the database. Pure: no database, no browser APIs, so the unit tests can feed
// it fixture rows and the dev story page can show it with sample data.
// loadReport.ts reads the rows; the API route sends what this returns.
//
// Every figure comes from the same code as the child's own screens, so the two
// never disagree:
//   - topics, "Mastered", strengths: the Progress page's topic rows
//     (progressTopicRows over nodeTopicRows for a keyed grade such as Grade 5),
//     banded by groupTopicsByBand / masteryBand. Their answers are counted from
//     the Attempt rows (`answerCounts`, each answer under one topic), so they do
//     not wait for Home to recompute the Brain Engine's analytics
//   - % right: from the same counts (every answer in the grade), so the topic
//     rows never add up to more than it; overallRight over the Progress table
//     when there are no counts (a grade with no topic tree)
//   - streak and the week chart: the practice moments from loadStreakAttempts
//     (answers plus finished Daily Challenges), counted in India-time days
//   - "Solved": right answers ever (as on the Progress page)
// What only the report shows (tests, lessons, flashcards, time) is counted here
// from its own rows; nothing is estimated or compared with other children.

import { FAMILY_TITLE, TOPIC_FAMILIES, topicFamily, type TopicFamily } from '@/data/topicColors';
import { masteryBand, type MasteryBandId } from '@/lib/masteryBand';
import { computeStreak, istDayNumber } from '@/lib/sharedUtils';
import { computeWeeklyData, weeklyWindowStart } from '@/lib/studentDashboard';
import { nodeTopicRows, type GradeAnswerCounts } from '@/lib/student/nodeTopics';
import {
  countInBand,
  groupTopicsByBand,
  overallRight,
  progressTopicRows,
  rightPct,
  strengthsAndPractice,
} from '@/lib/student/progressView';
import { testTypeLabel } from '@/lib/testTypeLabel';
import { isPastPapersEnabled } from '@/lib/pastPapers';
import { DAILY_CHALLENGE_KIND } from '@/lib/dailyChallenge';
import { buildExamReadyView, type ExamReadyView } from '@/lib/examReady';

// ─── What the report shows ───────────────────────────────────────────────────

export interface ParentReportTopic {
  /** Topic-tree node id ("gr5_equations") or, for Grade 4, the database topic id ("ch14"). */
  id: string;
  name: string;
  /** Answers counted for this topic, and the right ones among them. */
  attempted: number;
  correct: number;
  /** Right answers out of 100 (0 when nothing has been tried). */
  pct: number;
  band: MasteryBandId;
}

export interface ParentReportFamily {
  family: TopicFamily;
  title: string;
  /** Topics with at least one answer, best first. */
  started: ParentReportTopic[];
  /** Names of the family's topics with no answers yet, in book order. */
  notStarted: string[];
}

export interface ParentReportTest {
  /** "Quick test", "Full mock", … */
  label: string;
  /** Right answers. */
  score: number;
  totalQuestions: number;
  pct: number;
  /** When it was finished (ISO). */
  completedAt: string;
}

export interface ParentReportData {
  student: { name: string; grade: number };
  /** Practice answers in this grade: the Progress page's "% right". */
  overall: { attempted: number; correct: number; pct: number };
  stats: {
    /** Right answers ever, every grade (the Progress page's "solved"). */
    totalSolved: number;
    streakDays: number;
    /** Topics in the "Mastered" band, counted as the Progress page counts them. */
    mastered: number;
    started: number;
    topicsTotal: number;
  };
  /** The grade's topics by family, in the families' fixed order; empty families left out. */
  families: ParentReportFamily[];
  /** Going well, best first (at most 3). */
  strengths: ParentReportTopic[];
  /** Worth more practice, lowest first (at most 3). */
  toPractise: ParentReportTopic[];
  /** Practice per India-time day, the last 7 days (today last): same as the child's week chart. */
  weeklyData: Array<{ date: string; count: number }>;
  /** The same 7 India-time days. */
  week: {
    /** Practice questions answered (and Daily Challenges finished), as in the chart. */
    questions: number;
    activeDays: number;
    testsFinished: number;
    lessonsFinished: number;
    flashcardSessions: number;
    /**
     * About how long the child spent: answer times on practice questions, test
     * time, flashcard sessions and concept lessons. Null when nothing was timed.
     */
    minutes: number | null;
  };
  tests: {
    /** Tests finished with a score, ever. */
    finished: number;
    /** The latest few, newest first. */
    recent: ParentReportTest[];
  };
  /** Learning beyond practice questions, ever. */
  learning: {
    /** Concept lesson levels finished. */
    lessonLevels: number;
    /** "Explain it to me" walk-throughs watched to the end (Living Maths plays inside these). */
    walkthroughs: number;
    handsOn: number;
    drills: number;
    dailyChallenges: number;
    flashcardSessions: number;
    flashcardCards: number;
  };
  /**
   * Exam readiness (src/lib/examReady), from the same topic rows as the list
   * above. Null where the child's grade does not get it or there is nothing to show.
   */
  examReady: ExamReadyView | null;
}

// ─── The rows it is built from ───────────────────────────────────────────────

export interface ParentReportInput {
  now: Date;
  student: { name: string; grade: number };
  /** Progress table rows of the grade's database topics (Grade 5: the one "grade5" row). */
  gradeTopics: ReadonlyArray<{ id: string; name: string; attempted: number; correct: number }>;
  /** StudentAnalytics.topicMastery as stored (the Brain Engine's per-node numbers), or null. */
  storedNodeMastery: unknown;
  /**
   * The answers counted from the Attempt rows (loadGradeAnswerCounts). When
   * given, the topic rows and % right come from these, not from the stored rows.
   */
  answerCounts?: GradeAnswerCounts | null;
  /** loadStreakAttempts(): every answer and finished Daily Challenge, newest first. */
  practiceMoments: ReadonlyArray<{ createdAt: Date }>;
  totalSolved: number;
  /** Finished tests with a score, newest first. */
  tests: ReadonlyArray<{
    type: string;
    totalQuestions: number;
    score: number | null;
    timeLimitMs: number;
    startedAt: Date;
    completedAt: Date | null;
  }>;
  /** How many finished tests with a score there are in all (the list above may be cut short). */
  testsFinished: number;
  /** ContentView rows (one per piece of content). */
  contentViews: ReadonlyArray<{ kind: string; completedAt: Date | null }>;
  /** LessonProgress rows (one per concept lesson level finished). */
  lessonLevels: ReadonlyArray<{ completedAt: Date; durationSec: number }>;
  flashcardSessions: ReadonlyArray<{ createdAt: Date; cardsReviewed: number; duration: number }>;
  /** Attempt.timeTakenMs of the answers in the week window (0: not measured). */
  weekAnswerTimesMs: ReadonlyArray<number>;
  /**
   * Exam readiness, when the child's grade gets it (examReadyOffered): the topic ids
   * that have questions, or null when that read failed. Left out: no exam readiness.
   */
  examReady?: { withQuestions: ReadonlySet<string> | null } | null;
}

/** How many of the latest tests the report lists. */
export const RECENT_TESTS = 3;
/** How many topics each of "going well" and "worth more practice" lists. */
export const TOPIC_PICKS = 3;

function toTopic(t: { id: string; name: string; attempted: number; correct: number }): ParentReportTopic {
  const attempted = Math.max(0, t.attempted);
  const pct = rightPct(t);
  return {
    id: t.id,
    name: t.name,
    attempted,
    correct: Math.max(0, Math.min(t.correct, attempted)),
    pct,
    band: masteryBand(pct, attempted).id,
  };
}

function inWindow(when: Date | null | undefined, firstDay: number, lastDay: number): boolean {
  if (!when) return false;
  const day = istDayNumber(when);
  return day >= firstDay && day <= lastDay;
}

export function buildParentReport(input: ParentReportInput): ParentReportData {
  const { now, student } = input;

  // ── Topics: exactly the rows and bands of the child's Progress page ──
  const nodeTopics = nodeTopicRows(input.storedNodeMastery, student.grade, input.answerCounts);
  const rows = progressTopicRows({ topics: input.gradeTopics, nodeTopics });
  const groups = groupTopicsByBand(rows);
  const mastered = countInBand(groups, 'mastered');
  const started = rows.length - countInBand(groups, 'not_started');

  const topics = rows.map(toTopic);
  const families: ParentReportFamily[] = [];
  TOPIC_FAMILIES.forEach((family) => {
    const mine = topics.filter((t) => topicFamily(t.id) === family);
    if (mine.length === 0) return;
    families.push({
      family,
      title: FAMILY_TITLE[family],
      // Best first; equal scores keep the order of the book (sort is stable).
      started: mine.filter((t) => t.attempted > 0).sort((a, b) => b.pct - a.pct),
      notStarted: mine.filter((t) => t.attempted === 0).map((t) => t.name),
    });
  });
  const picks = strengthsAndPractice(topics);

  // ── The week: the last 7 India-time days, today included ──
  const lastDay = istDayNumber(now);
  const firstDay = istDayNumber(weeklyWindowStart(now));
  const weeklyData = computeWeeklyData(input.practiceMoments.slice(), false, now);
  const weekTests = input.tests.filter((t) => inWindow(t.completedAt, firstDay, lastDay));
  const weekLessons = input.lessonLevels.filter((l) => inWindow(l.completedAt, firstDay, lastDay));
  const weekCards = input.flashcardSessions.filter((s) => inWindow(s.createdAt, firstDay, lastDay));

  let timedMs = 0;
  input.weekAnswerTimesMs.forEach((ms) => {
    if (Number.isFinite(ms) && ms > 0) timedMs += ms;
  });
  weekTests.forEach((t) => {
    if (!t.completedAt) return;
    const spent = t.completedAt.getTime() - t.startedAt.getTime();
    if (spent > 0) timedMs += Math.min(spent, Math.max(0, t.timeLimitMs));
  });
  weekCards.forEach((s) => { if (s.duration > 0) timedMs += s.duration * 1000; });
  weekLessons.forEach((l) => { if (l.durationSec > 0) timedMs += l.durationSec * 1000; });
  const minutes = timedMs > 0 ? Math.max(1, Math.round(timedMs / 60_000)) : null;

  // ── Tests ──
  const recent: ParentReportTest[] = [];
  // "Past paper" only while the PAST_PAPERS_ENABLED switch is on (src/lib/pastPapers.ts).
  const pastPapersOn = isPastPapersEnabled();
  for (let i = 0; i < input.tests.length && recent.length < RECENT_TESTS; i++) {
    const t = input.tests[i];
    if (t.score === null || !t.completedAt || !(t.totalQuestions > 0)) continue;
    const score = Math.max(0, Math.min(Math.round(t.score), t.totalQuestions));
    recent.push({
      label: testTypeLabel(t.type, pastPapersOn),
      score,
      totalQuestions: t.totalQuestions,
      pct: Math.round((score / t.totalQuestions) * 100),
      completedAt: t.completedAt.toISOString(),
    });
  }

  // ── Learning beyond practice ──
  const finished = (kind: string) =>
    input.contentViews.filter((v) => v.kind === kind && v.completedAt).length;
  let flashcardCards = 0;
  input.flashcardSessions.forEach((s) => { if (s.cardsReviewed > 0) flashcardCards += s.cardsReviewed; });

  return {
    student: { name: student.name, grade: student.grade },
    overall: nodeTopics && input.answerCounts
      ? overallRight([input.answerCounts.overall])
      : overallRight(input.gradeTopics),
    stats: {
      totalSolved: Math.max(0, input.totalSolved),
      streakDays: computeStreak(input.practiceMoments.slice(), false, now),
      mastered,
      started,
      topicsTotal: rows.length,
    },
    families,
    strengths: picks.strengths.slice(0, TOPIC_PICKS),
    toPractise: picks.toPractise.slice(0, TOPIC_PICKS),
    weeklyData,
    week: {
      questions: weeklyData.reduce((s, d) => s + d.count, 0),
      activeDays: weeklyData.filter((d) => d.count > 0).length,
      testsFinished: weekTests.length,
      lessonsFinished: weekLessons.length,
      flashcardSessions: weekCards.length,
      minutes,
    },
    tests: { finished: Math.max(input.testsFinished, recent.length), recent },
    learning: {
      lessonLevels: input.lessonLevels.length,
      walkthroughs: finished('teach'),
      handsOn: finished('hands_on'),
      drills: finished('drill'),
      dailyChallenges: finished(DAILY_CHALLENGE_KIND),
      flashcardSessions: input.flashcardSessions.length,
      flashcardCards,
    },
    examReady: input.examReady ? buildExamReadyView(nodeTopics, input.examReady.withQuestions) : null,
  };
}
