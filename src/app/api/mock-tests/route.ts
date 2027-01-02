import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  generateMockPaper, listPastPapers, completeMockTest, isPastAnswerDeadline, MOCK_TEST_XP_PER_CORRECT,
} from '@/lib/mockTest';
import { addWeeklyXP } from '@/lib/leaderboard';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { PAST_PAPERS_OFF_MESSAGE, isPastPapersEnabled } from '@/lib/pastPapers';
import { TIMED_SET_OTHER_GRADE, TIMED_SET_SIZE, TIMED_SET_TYPE, TIMED_SET_UNAVAILABLE, timedSetNode } from '@/lib/timedSet';
import { generateTimedSet, timedSetOfferFor } from '@/lib/timedSetPaper';
import type { PYQYear } from '@/types';

/**
 * The kinds of test that can be started: the Tests screen's three, and the timed set
 * a topic page offers (src/lib/timedSet.ts). Nothing else can be started.
 */
const STARTABLE_TYPES = ['quick', 'ipm', 'pyq', TIMED_SET_TYPE] as const;
type StartableType = typeof STARTABLE_TYPES[number];

function isStartableType(value: unknown): value is StartableType {
  return typeof value === 'string' && (STARTABLE_TYPES as readonly string[]).indexOf(value) !== -1;
}

interface OpenTest {
  id: string;
  type: string;
  startedAt: Date;
  timeLimitMs: number;
  totalQuestions: number;
}

/** Closes every open test of this student without a score (the child chose to end it). */
async function closeOpenTests(studentId: string): Promise<void> {
  await prisma.mockTest.updateMany({
    where: { studentId, status: 'in_progress' },
    data: { status: 'abandoned', completedAt: new Date() },
  });
}

/**
 * Grades a test whose time ran out, from the answers saved in time, and awards
 * its XP. Only the request that actually completes it awards anything.
 */
async function gradeExpiredTest(testId: string, studentId: string): Promise<void> {
  const { completed, correct } = await completeMockTest(testId, studentId);
  if (completed && correct > 0) {
    await addWeeklyXP(studentId, correct * MOCK_TEST_XP_PER_CORRECT)
      .catch((err) => logError('[mock-tests] addWeeklyXP (expired test)', err));
  }
}

/**
 * The test this student still has open, if any. One whose time ran out is
 * graded here (what was answered in time is scored), so an old forgotten test
 * can never get in the way and its answers are not thrown away.
 */
async function findOpenTest(studentId: string): Promise<OpenTest | null> {
  const open = await prisma.mockTest.findMany({
    where: { studentId, status: 'in_progress' },
    orderBy: { startedAt: 'desc' },
    take: 5,
    select: { id: true, type: true, startedAt: true, timeLimitMs: true, totalQuestions: true },
  });
  let current: OpenTest | null = null;
  for (let i = 0; i < open.length; i++) {
    if (isPastAnswerDeadline(open[i])) {
      await gradeExpiredTest(open[i].id, studentId);
    } else if (!current) {
      current = open[i];
    }
  }
  return current;
}

// GET /api/mock-tests
// → { grade, pastPapersEnabled, pastPapers: [{ year, questions, fullSize, minutes }], inProgress: null | { testId, type, startedAt, timeLimitMs, totalQuestions, answered } }
// With PAST_PAPERS_ENABLED off (src/lib/pastPapers.ts): pastPapersEnabled false and no past papers.
export async function GET() {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const [open, student] = await Promise.all([
      findOpenTest(studentId),
      prisma.student.findUnique({ where: { id: studentId }, select: { grade: true } }),
    ]);
    const grade = student?.grade ?? 4;
    // The real past papers this grade can sit, counted from the bank itself (none while
    // the PAST_PAPERS_ENABLED switch is off).
    const pastPapersEnabled = isPastPapersEnabled();
    const pastPapers = pastPapersEnabled ? await listPastPapers(grade) : [];
    if (!open) {
      return NextResponse.json(
        { inProgress: null, grade, pastPapersEnabled, pastPapers },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    const answered = await prisma.mockTestResponse.count({
      where: { mockTestId: open.id, selectedAnswer: { not: null } },
    });
    return NextResponse.json(
      {
        grade,
        pastPapersEnabled,
        pastPapers,
        inProgress: {
          testId: open.id,
          type: open.type,
          startedAt: open.startedAt.toISOString(),
          timeLimitMs: open.timeLimitMs,
          totalQuestions: open.totalQuestions,
          answered,
        },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    logError('[mock-tests GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/mock-tests
// Body: { type: 'quick' | 'ipm' | 'pyq', year?, replace? } or { type: 'timed', topic, replace? }
// The paper is always built for the student's own grade, read on the server. A timed
// set (`topic`: a topic-tree node id) is on one topic of that grade, and only where the
// topic offers one (src/lib/timedSet.ts); it takes no year, and no other test takes a topic.
// With a test already open: `replace: true` closes it and starts the new one;
// otherwise the open test is returned ({ resumed: true }) and nothing is created.
export async function POST(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit: 5 test creations per 10 minutes per student
    if (!checkRateLimit(`mock-tests:${studentId}`, 5, 600_000)) {
      return NextResponse.json({ error: 'Too many tests created. Try again later.' }, { status: 429 });
    }

    const { type, year, replace, topic } = validateBody<{
      type: string;
      year?: PYQYear;
      replace?: boolean;
      topic?: string;
    }>(
      await req.json(),
      { type: 'string', year: 'number?', replace: 'boolean?', topic: 'string?' },
    );

    if (!isStartableType(type)) {
      return NextResponse.json({ error: 'Invalid test type' }, { status: 400 });
    }
    // A timed set is on one known topic and takes no year; no other test takes a topic.
    // Anything else is refused with a kind line the topic page shows as it is.
    const timedNode = type === TIMED_SET_TYPE ? timedSetNode(topic) : null;
    if (type === TIMED_SET_TYPE && (!timedNode || year != null)) {
      return NextResponse.json({ error: TIMED_SET_UNAVAILABLE }, { status: 400 });
    }
    if (type !== TIMED_SET_TYPE && topic != null) {
      return NextResponse.json({ error: 'Invalid test type' }, { status: 400 });
    }
    // Past papers switched off (PAST_PAPERS_ENABLED): none can be started. A kind line the
    // Tests screen shows as it is; nothing is read or created.
    if (type === 'pyq' && !isPastPapersEnabled()) {
      return NextResponse.json({ error: PAST_PAPERS_OFF_MESSAGE, unavailable: true }, { status: 403 });
    }
    if (type === 'pyq' && !year) {
      return NextResponse.json({ error: 'year required for pyq type' }, { status: 400 });
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, grade: true },
    });
    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }
    const grade = student.grade;

    // A timed set is for a topic of the child's own grade, and only where that topic has
    // enough questions for a whole set. Checked before any open test is closed.
    if (timedNode) {
      if (timedNode.grade !== grade) {
        return NextResponse.json({ error: TIMED_SET_OTHER_GRADE }, { status: 400 });
      }
      if (!(await timedSetOfferFor(timedNode.id))) {
        return NextResponse.json({ error: TIMED_SET_UNAVAILABLE }, { status: 400 });
      }
    }

    // A past paper must be one this grade really has: the year decides which
    // real questions are served, so it is never taken on trust.
    if (type === 'pyq') {
      const papers = await listPastPapers(grade);
      if (!papers.some((p) => p.year === year)) {
        return NextResponse.json({ error: 'That past paper is not available for your grade.' }, { status: 400 });
      }
    }

    // A test already open (and still within its time)? Either the child asked
    // to end it and start this one, or they get it back instead of a new one.
    const existing = await findOpenTest(studentId);
    if (existing) {
      if (replace === true) {
        await closeOpenTests(studentId);
      } else {
        return NextResponse.json({ testId: existing.id, resumed: true, type: existing.type });
      }
    }

    // Generate paper OUTSIDE the transaction — these run multiple DB queries
    // and would cause lock contention / timeouts inside a transaction
    const paper = timedNode
      ? await generateTimedSet(studentId, timedNode)
      : await generateMockPaper(studentId, type as Exclude<StartableType, typeof TIMED_SET_TYPE>, type === 'pyq' ? year : undefined, grade);

    // A timed set is whole or not at all (never a short set).
    if (timedNode && paper.questions.length < TIMED_SET_SIZE) {
      logError(`[mock-tests POST] timed set short: ${paper.questions.length} for ${timedNode.id} student=${studentId}`);
      return NextResponse.json({ error: TIMED_SET_UNAVAILABLE }, { status: 400 });
    }
    if (paper.questions.length === 0) {
      logError(`[mock-tests POST] 0 questions for type=${type} grade=${grade} student=${studentId}`);
      return NextResponse.json({ error: 'Not enough questions available for this test type. Please try a different test.' }, { status: 500 });
    }

    // Create MockTest + responses atomically (lightweight — just inserts)
    const result = await prisma.$transaction(async (tx) => {
      // Re-check inside transaction to prevent race between concurrent requests
      const existingInTx = await tx.mockTest.findFirst({
        where: { studentId, status: 'in_progress' },
        select: { id: true },
      });
      if (existingInTx) {
        return { testId: existingInTx.id, resumed: true };
      }

      const mockTest = await tx.mockTest.create({
        data: {
          studentId,
          type,
          totalQuestions: paper.questions.length,
          timeLimitMs: paper.timeLimitMs,
          status: 'in_progress',
          responses: {
            createMany: {
              data: paper.questions.map((q, idx) => ({
                questionId: q.id,
                questionNumber: idx + 1,
              })),
            },
          },
        },
      });

      return { testId: mockTest.id, resumed: false };
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[mock-tests POST]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
