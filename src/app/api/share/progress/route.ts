import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit, rateLimitHits, recordRateLimitHit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { getTopicsCached } from '@/lib/topicCache';
import { computeStreak } from '@/lib/sharedUtils';
import { loadStreakAttempts } from '@/lib/student/streakData';
import { buildReportEmail, reportTopicName } from '@/lib/emailReport';
import { isEmailConfigured, publicBaseUrl, sendEmail } from '@/lib/mailer';
import { bandMoves, topicThatHelpsNext, weekNumbers, REPORT_WEEK_MS } from '@/lib/weeklyReport/decide';
import { makeUnsubscribeToken } from '@/lib/weeklyReport/unsubscribeToken';
import { chapterProgressRows, weekTopicLines } from '@/lib/weeklyReport/topics';
import { loadGradeAnswerCounts } from '@/lib/student/nodeCounts';
import { belongsToParentAccount, parentEmailOnRecord } from '@/lib/parentEmail';
import {
  SHARED_ENOUGH_TODAY_LINE, emailSafeName, normaliseEmail, parentEmailRecentlyChanged, takeShareEmailToAddress,
} from '@/lib/shareEmailGuard';
import {
  PROGRESS_LIMIT_LINE, PROGRESS_NEW_EMAIL_LINE, PROGRESS_NOTHING_YET_LINE, PROGRESS_NOT_NOW_LINE,
  PROGRESS_NOT_SET_UP_LINE, PROGRESS_NO_EMAIL_LINE, PROGRESS_OPTED_OUT_LINE, PROGRESS_SENDS_PER_DAY,
  PROGRESS_SENT_LINE, PROGRESS_SLOW_DOWN_LINE, progressSendDayKey, type ProgressReply,
} from '@/lib/shareProgress';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60_000;
/** Upper bound on the week's answers read. */
const WEEK_MAX_ROWS = 5000;

const NO_STORE = { 'Cache-Control': 'private, no-store' };

function reply(body: ProgressReply, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

// POST /api/share/progress   body: {}
// "Send my progress to my grown-up": the signed-in child's last 7 days, as the
// weekly report email, to the parent email on record (the parent account's
// email, else the one given at sign-up). The child types no address and never
// sees it: every answer is { sent, message } with a kind line.
//
// Every number in the email is counted from the database; nothing is written
// by a model. Limits: 5 a minute and PROGRESS_SENDS_PER_DAY a day per child,
// plus the per-address daily cap and the cooling-off after a parent-email
// change from src/lib/shareEmailGuard.ts (shared with the share sheet).
export async function POST(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
    }

    if (!checkRateLimit(`share-progress:${studentId}`, 5, 60_000)) {
      return reply({ sent: false, message: PROGRESS_SLOW_DOWN_LINE }, 429);
    }

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers: NO_STORE });
    }
    validateBody<Record<string, never>>(raw, {});

    const now = new Date();
    const dayKey = progressSendDayKey(studentId, now.getTime());
    if (rateLimitHits(dayKey) >= PROGRESS_SENDS_PER_DAY) {
      return reply({ sent: false, message: PROGRESS_LIMIT_LINE }, 429);
    }

    const student = await prisma.student.findUnique({
      where:  { id: studentId },
      select: {
        id: true, name: true, grade: true, weeklyReportOptOut: true, parentEmail: true,
        parent: { select: { email: true, deletedAt: true, emailVerifiedAt: true } },
      },
    });
    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404, headers: NO_STORE });
    }

    const to = parentEmailOnRecord(student);
    if (!to) return reply({ sent: false, message: PROGRESS_NO_EMAIL_LINE });
    // The unsubscribe link in the weekly email stops these too.
    if (student.weeklyReportOptOut) return reply({ sent: false, message: PROGRESS_OPTED_OUT_LINE });

    // Every email carries a working unsubscribe link, which needs the signing secret.
    const token = makeUnsubscribeToken(student.id);
    if (!isEmailConfigured() || !token) return reply({ sent: false, message: PROGRESS_NOT_SET_UP_LINE });

    // A parent email changed in the last day waits, unless it is the proved
    // email of the parent account the child belongs to.
    const linked = belongsToParentAccount(student);
    const proved = Boolean(
      linked && student.parent?.emailVerifiedAt && normaliseEmail(student.parent.email) === to,
    );
    if (parentEmailRecentlyChanged(studentId) && !proved) {
      return reply({ sent: false, message: PROGRESS_NEW_EMAIL_LINE }, 429);
    }

    const weekStart = new Date(now.getTime() - REPORT_WEEK_MS);
    const [week, progress, streakAttempts, topics] = await Promise.all([
      prisma.attempt.findMany({
        where:  { studentId, createdAt: { gte: weekStart } },
        select: { isCorrect: true, createdAt: true, question: { select: { topicId: true, subTopic: true, nodeId: true } } },
        orderBy: { createdAt: 'desc' },
        take: WEEK_MAX_ROWS,
      }),
      prisma.progress.findMany({
        where:  { studentId },
        select: { topicId: true, attempted: true, correct: true },
      }),
      loadStreakAttempts(studentId, now),
      getTopicsCached(),
    ]);

    // The same topic lines as the weekly email and the parent's report: one per
    // chapter for a keyed grade such as Grade 5 (src/lib/weeklyReport/topics.ts).
    const lines = weekTopicLines(student.grade);
    const numbers = weekNumbers(
      week.map((a) => ({ topicId: lines.lineFor(a.question), isCorrect: a.isCorrect, createdAt: a.createdAt })),
      now,
    );
    if (numbers.questionsAnswered === 0) return reply({ sent: false, message: PROGRESS_NOTHING_YET_LINE });
    // A chapter's totals so far come from the answers (the report's count), read
    // before the day's sends are counted.
    const moveRows = lines.byChapter
      ? chapterProgressRows((await loadGradeAnswerCounts(student.id, student.grade))?.byNode)
      : progress;

    // At most a few emails a day to one address, whichever child or screen sends them.
    if (!takeShareEmailToAddress(to, now.getTime())) {
      return reply({ sent: false, message: SHARED_ENOUGH_TODAY_LINE }, 429);
    }
    // Counted before sending, so two taps at once cannot both get through.
    recordRateLimitHit(dayKey, DAY_MS);

    const topicName = (id: string) => lines.chapterName(id) ?? reportTopicName(id, topics.find((t) => t.id === id)?.name);
    const helpsNextId = topicThatHelpsNext(numbers.topics);
    const baseUrl = publicBaseUrl();
    const { subject, html } = buildReportEmail({
      studentName: emailSafeName(student.name),
      questionsAnswered: numbers.questionsAnswered,
      questionsCorrect: numbers.questionsCorrect,
      daysPractised: numbers.daysPractised,
      streakDays: computeStreak(streakAttempts, false, now),
      topics: numbers.topics.map((t) => ({ name: topicName(t.topicId), answered: t.answered, correct: t.correct })),
      bandMoves: bandMoves(moveRows, numbers.topics).map((m) => ({ name: topicName(m.topicId), from: m.from, to: m.to })),
      helpsNext: helpsNextId ? topicName(helpsNextId) : null,
      proof: null,
      ctaUrl: linked ? `${baseUrl}/parent/${student.id}` : `${baseUrl}/auth/parent-link/request`,
      ctaLabel: linked ? 'See the full picture' : 'Set up your parent account',
      unsubscribeUrl: `${baseUrl}/auth/unsubscribe?token=${encodeURIComponent(token)}`,
      askedByChild: true,
      now,
    });

    const sent = await sendEmail('share/progress', {
      to,
      subject,
      html,
      headers: {
        'List-Unsubscribe': `<${baseUrl}/api/reports/unsubscribe?token=${encodeURIComponent(token)}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });
    if (!sent.ok) {
      if (sent.reason === 'not_configured') return reply({ sent: false, message: PROGRESS_NOT_SET_UP_LINE });
      return reply({ sent: false, message: PROGRESS_NOT_NOW_LINE }, 502);
    }
    return reply({ sent: true, message: PROGRESS_SENT_LINE });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400, headers: NO_STORE });
    }
    logError('[share/progress]', err);
    return reply({ sent: false, message: PROGRESS_NOT_NOW_LINE }, 500);
  }
}
