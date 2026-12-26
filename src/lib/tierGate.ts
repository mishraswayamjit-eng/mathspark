/**
 * tierGate.ts — the server's own check of paid-tier limits.
 *
 * The browser hides locked grades and stops the free trial, but a request can
 * skip the browser. Every route that serves paid content asks this module
 * before it serves anything.
 *
 * While payments are switched off (`MONETIZATION_ENABLED = false`) every check
 * here returns "allowed" at once, without touching the database.
 *
 * Who counts as paid: a student with an Order that is `paid` and has not yet
 * expired. `Student.subscriptionId` alone is not enough, because nothing
 * clears it when the plan runs out.
 */
import { prisma } from '@/lib/db';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { getTopicGrade, isGradeAccessible } from '@/lib/gradeAccess';
import { FREE_DAILY_MINUTES, isPracticeAllowed } from '@/lib/usageLimits';
import { istDayStart, usageDayKey } from '@/lib/sharedUtils';

/** Questions a student without a plan may answer before the trial ends. */
export const TRIAL_FREE_QUESTIONS = 10;
/** Questions a day on a grade that the plan opens only as a sample. */
export const SAMPLE_QUESTIONS_PER_DAY = 5;

export type PracticeBlockCode = 'grade_locked' | 'sample_limit' | 'trial_limit' | 'usage_limit';

export interface PracticeBlock {
  code: PracticeBlockCode;
  /** The practice page screen that explains this stop. */
  phase: 'trial_limit' | 'usage_limit';
  /** Child-friendly words for the stop. */
  message: string;
}

const BLOCKS: Record<PracticeBlockCode, PracticeBlock> = {
  grade_locked: {
    code: 'grade_locked',
    phase: 'trial_limit',
    message: 'This grade opens up with a plan. Ask a grown-up to have a look with you!',
  },
  sample_limit: {
    code: 'sample_limit',
    phase: 'trial_limit',
    message: 'That was all the sample questions for today. Come back tomorrow, or ask a grown-up about a plan!',
  },
  trial_limit: {
    code: 'trial_limit',
    phase: 'trial_limit',
    message: 'You have used your free questions for today. Come back tomorrow for more, or ask a grown-up about a plan!',
  },
  usage_limit: {
    code: 'usage_limit',
    phase: 'usage_limit',
    message: 'You have practised a lot today. Time for a break. See you tomorrow!',
  },
};

/** The JSON body (sent with HTTP 403) for a stopped request. */
export function practiceBlockBody(block: PracticeBlock): {
  error: string;
  code: PracticeBlockCode;
  phase: PracticeBlock['phase'];
  message: string;
} {
  return { error: block.message, code: block.code, phase: block.phase, message: block.message };
}

/** The plan a student has paid for and that is still running. */
export interface EffectivePlan {
  tier: number;
  dailyLimitMinutes: number;
  aiChatDailyLimit: number;
}

/**
 * The best plan among the student's paid, unexpired orders, or null when there
 * is none (never paid, or every plan has run out).
 */
export async function getEffectivePlan(studentId: string, now: Date = new Date()): Promise<EffectivePlan | null> {
  const orders = await prisma.order.findMany({
    where: { studentId, paymentStatus: 'paid', expiresAt: { gt: now } },
    select: {
      subscription: { select: { tier: true, dailyLimitMinutes: true, aiChatDailyLimit: true } },
    },
    take: 20,
  });
  let best: EffectivePlan | null = null;
  for (let i = 0; i < orders.length; i++) {
    const s = orders[i].subscription;
    if (!best || s.tier > best.tier) {
      best = { tier: s.tier, dailyLimitMinutes: s.dailyLimitMinutes, aiChatDailyLimit: s.aiChatDailyLimit };
    }
  }
  return best;
}

export interface PracticeAccessInput {
  studentGrade: number;
  topicGrade: number;
  /** The tier of the running plan; 0 without one. */
  tier: number;
  isSubscribed: boolean;
  lifetimeQuestions: number;
  todayQuestions: number;
  /** Answers given today (India time) in this topic. */
  todayTopicQuestions: number;
  usedMinutesToday: number;
  limitMinutes: number;
}

/**
 * The paid-tier rules for serving one more practice question, matching what
 * the chapters and practice pages already do in the browser:
 * - a grade outside the plan is locked;
 * - without a plan, after TRIAL_FREE_QUESTIONS answers, one question a day;
 * - a sample grade gives SAMPLE_QUESTIONS_PER_DAY questions a day;
 * - the plan's daily minutes.
 * Returns null when the question may be served.
 */
export function decidePracticeAccess(input: PracticeAccessInput): PracticeBlock | null {
  const access = isGradeAccessible(input.topicGrade, input.studentGrade, input.tier);
  if (access.locked) return BLOCKS.grade_locked;
  if (
    !input.isSubscribed &&
    input.lifetimeQuestions >= TRIAL_FREE_QUESTIONS &&
    input.todayQuestions >= 1
  ) {
    return BLOCKS.trial_limit;
  }
  if (!access.full && access.sample && input.todayTopicQuestions >= SAMPLE_QUESTIONS_PER_DAY) {
    return BLOCKS.sample_limit;
  }
  if (!isPracticeAllowed(input.usedMinutesToday, input.limitMinutes)) return BLOCKS.usage_limit;
  return null;
}

/**
 * May this student be served another practice question in `topicId`?
 * Returns null when yes (always, while payments are switched off), or the
 * reason to stop.
 */
export async function checkPracticeAccess(studentId: string, topicId: string): Promise<PracticeBlock | null> {
  if (!MONETIZATION_ENABLED) return null;

  const now = new Date();
  const dayStart = istDayStart(now);
  const [student, plan, lifetimeQuestions, todayQuestions, todayTopicQuestions, log] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId }, select: { grade: true } }),
    getEffectivePlan(studentId, now),
    prisma.attempt.count({ where: { studentId } }),
    prisma.attempt.count({ where: { studentId, createdAt: { gte: dayStart } } }),
    prisma.attempt.count({ where: { studentId, createdAt: { gte: dayStart }, question: { topicId } } }),
    prisma.usageLog.findUnique({
      where: { studentId_date: { studentId, date: usageDayKey(now) } },
      select: { minutesUsed: true },
    }),
  ]);
  // A signed-in id with no student row: serve nothing paid.
  if (!student) return BLOCKS.trial_limit;

  return decidePracticeAccess({
    studentGrade: student.grade,
    topicGrade: getTopicGrade(topicId),
    tier: plan ? plan.tier : 0,
    isSubscribed: plan !== null,
    lifetimeQuestions,
    todayQuestions,
    todayTopicQuestions,
    usedMinutesToday: log ? log.minutesUsed : 0,
    limitMinutes: plan ? plan.dailyLimitMinutes : FREE_DAILY_MINUTES,
  });
}
