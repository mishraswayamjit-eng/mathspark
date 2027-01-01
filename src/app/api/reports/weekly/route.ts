import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { buildQuietWeekEmail, buildReportEmail, reportTopicName } from '@/lib/emailReport';
import { computeStreak } from '@/lib/sharedUtils';
import { getTopicsCached } from '@/lib/topicCache';
import { verifyCronSecret } from '@/lib/adminAuth';
import { generateReportNarrative } from '@/lib/llm/reportNarrative';
import { isLlmConfigured } from '@/lib/llm/client';
import { isEmailConfigured, publicBaseUrl, sendEmail } from '@/lib/mailer';
import { logError } from '@/lib/logger';
import {
  bandMoves, dueCutoff, reportKind, reportRecipient, topicThatHelpsNext, weekNumbers, REPORT_WEEK_MS,
} from '@/lib/weeklyReport/decide';
import { isEmailSafeQuestion, pickProofPair, proofCandidates, type ProofPair } from '@/lib/weeklyReport/proof';
import { makeUnsubscribeToken } from '@/lib/weeklyReport/unsubscribeToken';
import { chapterProgressRows, weekTopicLines, type WeekTopicLines } from '@/lib/weeklyReport/topics';
import { loadGradeAnswerCounts } from '@/lib/student/nodeCounts';
import type { GradeAnswerCounts } from '@/lib/student/nodeTopics';

export const dynamic = 'force-dynamic';

// GET /api/reports/weekly: the weekly email to parents.
// Called by Vercel Cron (vercel.json: Sundays 12:30 UTC = 6:00 pm in India) with
// Authorization: Bearer {CRON_SECRET}, the same check as /api/cron/process-leagues.
//
// One email per child per week:
//   - the child practised in the last 7 days → the weekly report;
//   - they did not, but did the week before → one short "we missed you" note;
//   - otherwise nothing.
// It goes to the linked parent account's email, else the parent email typed at
// sign-up; never to a parent who unsubscribed.
//
// Topic lines are the ones the parent's report shows (src/lib/weeklyReport/topics.ts):
// for a keyed grade such as Grade 5 (all its questions under one database topic)
// one line per chapter, from each question's own node; otherwise one per topic.
//
// Safe to call twice: a child is claimed (lastReportSentAt = now) in one
// conditional update BEFORE the email is sent, so a second call, even one
// running at the same moment, finds the child already done. If the send fails
// the claim is put back so the next call tries again.
//
// Bounded: children are read BATCH at a time and the run stops starting new
// batches after BUDGET_MS, well inside the 60-second function limit. The answer
// says `more: true` when children are left; calling again carries on with them.

const BATCH = 10;
const CONCURRENCY = 5;
const BUDGET_MS = 38_000;
/** How far back the light read goes (for the streak). */
const STREAK_WINDOW_MS = 60 * 24 * 60 * 60 * 1000;
/** A closing note that takes longer than this is left out (the static line is used). */
const NARRATIVE_TIMEOUT_MS = 6_000;

type Outcome = 'weekly' | 'quiet' | 'skipped' | 'failed';

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), ms);
    work.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(undefined); },
    );
  });
}

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) {
    logError('[reports/weekly] CRON_SECRET is not set');
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
  }
  if (!verifyCronSecret(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Email not set up, or no secret to sign the unsubscribe link with: send
  // nothing (every email must carry a working unsubscribe link) and say so.
  if (!isEmailConfigured() || !process.env.NEXTAUTH_SECRET) {
    logError('[reports/weekly] email is not set up (RESEND_API_KEY, RESEND_FROM_EMAIL and NEXTAUTH_SECRET are needed); nothing was sent');
    return NextResponse.json({ weekly: 0, quiet: 0, skipped: 0, failed: 0, more: false, emailConfigured: false });
  }

  const started = Date.now();
  const now = new Date();
  const weekStart = new Date(now.getTime() - REPORT_WEEK_MS);
  const twoWeeksAgo = new Date(now.getTime() - 2 * REPORT_WEEK_MS);
  const cutoff = dueCutoff(now);
  const baseUrl = publicBaseUrl();

  const counts: Record<Outcome, number> = { weekly: 0, quiet: 0, skipped: 0, failed: 0 };
  let cursor: string | null = null;
  let more = false;

  try {
    const topics = await getTopicsCached();
    const topicName = (id: string) => reportTopicName(id, topics.find((t) => t.id === id)?.name);
    const linesByGrade = new Map<number, WeekTopicLines>();
    const linesFor = (grade: number): WeekTopicLines => {
      let lines = linesByGrade.get(grade);
      if (!lines) { lines = weekTopicLines(grade); linesByGrade.set(grade, lines); }
      return lines;
    };

    for (;;) {
      if (Date.now() - started > BUDGET_MS) { more = true; break; }

      // Children an email could be due for: not unsubscribed, not emailed this
      // week, with somewhere to send it, and with practice in the last two weeks.
      const where: Prisma.StudentWhereInput = {
        deletedAt: null,
        weeklyReportOptOut: false,
        AND: [
          { OR: [{ lastReportSentAt: null }, { lastReportSentAt: { lt: cutoff } }] },
          { parent: { is: { deletedAt: null, emailVerifiedAt: { not: null } } } },
        ],
        attempts: { some: { createdAt: { gte: twoWeeksAgo } } },
        ...(cursor ? { id: { gt: cursor } } : {}),
      };
      const students = await prisma.student.findMany({
        where,
        orderBy: { id: 'asc' },
        take: BATCH,
        select: {
          id: true, name: true, grade: true, parentId: true,
          lastReportSentAt: true, weeklyReportOptOut: true,
          parent: { select: { email: true, deletedAt: true, emailVerifiedAt: true } },
        },
      });
      if (students.length === 0) break;
      cursor = students[students.length - 1].id;
      const ids = students.map((s) => s.id);

      const [recent, week, progress] = await Promise.all([
        // Light read: when the child practised (for the kind of email and the streak).
        prisma.attempt.findMany({
          where: { studentId: { in: ids }, createdAt: { gte: new Date(now.getTime() - STREAK_WINDOW_MS) } },
          select: { studentId: true, createdAt: true },
        }),
        // This week's answers, with the question each was for.
        prisma.attempt.findMany({
          where: { studentId: { in: ids }, createdAt: { gte: weekStart } },
          select: {
            studentId: true, questionId: true, isCorrect: true, hintUsed: true, createdAt: true,
            question: {
              select: {
                topicId: true, subTopic: true, nodeId: true,
                questionText: true, questionLatex: true, interactionType: true,
              },
            },
          },
        }),
        prisma.progress.findMany({
          where: { studentId: { in: ids } },
          select: { studentId: true, topicId: true, attempted: true, correct: true, mastery: true },
        }),
      ]);

      // For a keyed grade, every answer so far per chapter (the parent report's own
      // count), so a chapter's band at the start of the week can be worked out.
      // Only for children who practised this week.
      const chapterCounts = new Map<string, GradeAnswerCounts | null>();
      await Promise.all(students
        .filter((s) => linesFor(s.grade).byChapter && week.some((a) => a.studentId === s.id))
        .map(async (s) => { chapterCounts.set(s.id, await loadGradeAnswerCounts(s.id, s.grade)); }));

      // Proof-of-learning candidates per child, then one read to drop "solves" of
      // questions the child had already tried before this week. An answer no
      // topic line takes is left out (it has no topic to name).
      const candidates = new Map<string, ProofPair[]>();
      for (const s of students) {
        const lines = linesFor(s.grade);
        const mine = week.filter((a) => a.studentId === s.id).flatMap((a) => {
          const topicId = lines.lineFor(a.question);
          if (topicId === null) return [];
          return [{
            questionId: a.questionId,
            topicId,
            questionText: a.question.questionText,
            emailSafe: isEmailSafeQuestion(a.question),
            isCorrect: a.isCorrect,
            hintUsed: a.hintUsed,
            createdAt: a.createdAt,
          }];
        });
        candidates.set(s.id, proofCandidates(mine).slice(0, 5));
      }
      const solvedIds = Array.from(new Set(
        Array.from(candidates.values()).flatMap((list) => list.map((p) => p.solved.questionId)),
      ));
      const earlier = solvedIds.length === 0 ? [] : await prisma.attempt.findMany({
        where: { studentId: { in: ids }, questionId: { in: solvedIds }, createdAt: { lt: weekStart } },
        select: { studentId: true, questionId: true },
        distinct: ['studentId', 'questionId'],
      });

      const sendOne = async (student: (typeof students)[number]): Promise<Outcome> => {
        const to = reportRecipient(student);
        if (!to) return 'skipped';
        const myRecent = recent.filter((a) => a.studentId === student.id);
        const kind = reportKind({
          now, lastReportSentAt: student.lastReportSentAt, attemptTimes: myRecent.map((a) => a.createdAt),
        });
        if (kind === 'none') return 'skipped';
        const token = makeUnsubscribeToken(student.id);
        if (!token) return 'skipped';

        // Claim the child before sending. Count 0 = another run got there first.
        const claimed = await prisma.student.updateMany({
          where: {
            id: student.id,
            weeklyReportOptOut: false,
            OR: [{ lastReportSentAt: null }, { lastReportSentAt: { lt: cutoff } }],
          },
          data: { lastReportSentAt: now },
        });
        if (claimed.count !== 1) return 'skipped';

        const unsubscribeUrl = `${baseUrl}/auth/unsubscribe?token=${encodeURIComponent(token)}`;
        const linked = !!student.parentId;
        const ctaUrl = linked ? `${baseUrl}/parent/${student.id}` : `${baseUrl}/auth/parent-link/request`;

        let email: { subject: string; html: string };
        if (kind === 'quiet') {
          email = buildQuietWeekEmail({ studentName: student.name, ctaUrl: baseUrl, unsubscribeUrl, now });
        } else {
          const lines = linesFor(student.grade);
          const nameOf = (id: string) => lines.chapterName(id) ?? topicName(id);
          const myWeek = week.filter((a) => a.studentId === student.id);
          const numbers = weekNumbers(
            myWeek.map((a) => ({ topicId: lines.lineFor(a.question), isCorrect: a.isCorrect, createdAt: a.createdAt })),
            now,
          );
          const myProgress = progress.filter((p) => p.studentId === student.id);
          // A chapter's totals come from the answers (the report's count); a
          // per-topic grade's from its Progress rows.
          const moves = bandMoves(
            lines.byChapter ? chapterProgressRows(chapterCounts.get(student.id)?.byNode) : myProgress,
            numbers.topics,
          );
          const helpsNextId = topicThatHelpsNext(numbers.topics);
          const triedBefore = new Set(earlier.filter((e) => e.studentId === student.id).map((e) => e.questionId));
          const pair = pickProofPair(candidates.get(student.id) ?? [], triedBefore);
          const streakDays = computeStreak(myRecent, false, now);
          const weekTopics = numbers.topics.map((t) => ({ name: nameOf(t.topicId), answered: t.answered, correct: t.correct }));

          // The closing note may come from the model (grounded on these same
          // numbers); everything else in the email is counted, not written.
          const encouragement = isLlmConfigured()
            ? await withTimeout(generateReportNarrative({
                studentName: student.name,
                grade: student.grade,
                weeklyCorrect: numbers.questionsCorrect,
                accuracy: numbers.questionsAnswered > 0
                  ? Math.round((numbers.questionsCorrect / numbers.questionsAnswered) * 100) : 0,
                streakDays,
                topicsMastered: myProgress.filter((p) => p.mastery === 'Mastered').length,
                strongestTopics: [...numbers.topics]
                  .filter((t) => t.answered >= 3)
                  .sort((a, b) => b.correct / b.answered - a.correct / a.answered)
                  .slice(0, 2)
                  .map((t) => nameOf(t.topicId)),
                weakestTopics: helpsNextId ? [nameOf(helpsNextId)] : [],
              }), NARRATIVE_TIMEOUT_MS)
            : undefined;

          email = buildReportEmail({
            studentName: student.name,
            questionsAnswered: numbers.questionsAnswered,
            questionsCorrect: numbers.questionsCorrect,
            daysPractised: numbers.daysPractised,
            streakDays,
            topics: weekTopics,
            bandMoves: moves.map((m) => ({ name: nameOf(m.topicId), from: m.from, to: m.to })),
            helpsNext: helpsNextId ? nameOf(helpsNextId) : null,
            proof: pair ? {
              topicName: nameOf(pair.topicId),
              missedDay: pair.missed.day, missedText: pair.missed.questionText,
              solvedDay: pair.solved.day, solvedText: pair.solved.questionText,
            } : null,
            encouragement,
            ctaUrl,
            ctaLabel: linked ? 'See the full picture' : 'Set up your parent account',
            unsubscribeUrl,
            now,
          });
        }

        const sent = await sendEmail('reports/weekly', {
          to,
          subject: email.subject,
          html: email.html,
          headers: {
            // One-click unsubscribe for mail apps that show their own button (RFC 8058).
            'List-Unsubscribe': `<${baseUrl}/api/reports/unsubscribe?token=${encodeURIComponent(token)}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        });
        if (!sent.ok) {
          // Put the claim back so the next call tries this child again.
          await prisma.student.updateMany({
            where: { id: student.id, lastReportSentAt: now },
            data: { lastReportSentAt: student.lastReportSentAt },
          });
          return 'failed';
        }
        return kind;
      };

      for (let i = 0; i < students.length; i += CONCURRENCY) {
        const results = await Promise.allSettled(students.slice(i, i + CONCURRENCY).map(sendOne));
        for (const r of results) {
          if (r.status === 'fulfilled') counts[r.value]++;
          else { counts.failed++; logError('[reports/weekly] one child could not be processed', r.reason); }
        }
      }

      if (students.length < BATCH) break;
    }
  } catch (err) {
    logError('[reports/weekly]', err);
    return NextResponse.json({ error: 'Internal server error', ...counts }, { status: 500 });
  }

  return NextResponse.json({ ...counts, more, emailConfigured: true });
}
