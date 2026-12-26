import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { addWeeklyXP } from '@/lib/leaderboard';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { completeMockTest, MOCK_TEST_XP_PER_CORRECT } from '@/lib/mockTest';
import { logError } from '@/lib/logger';

// POST /api/mock-tests/[testId]/submit
// Idempotent — re-submitting returns existing results. Only answers saved within
// the time limit (plus grace) are scored.
export async function POST(
  _req: Request,
  { params }: { params: { testId: string } },
) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!checkRateLimit(`mock-tests-submit:${studentId}`, 20, 600_000)) {
      return NextResponse.json({ error: 'Too many requests. Try again in a moment.' }, { status: 429 });
    }

    const { testId } = params;

    const mockTest = await prisma.mockTest.findUnique({
      where: { id: testId },
      select: { studentId: true, status: true },
    });

    if (!mockTest) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    // Ownership check
    if (mockTest.studentId !== studentId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Idempotent: already completed
    if (mockTest.status === 'completed') {
      return NextResponse.json({ testId });
    }
    // A test the child ended without a score stays that way.
    if (mockTest.status === 'abandoned') {
      return NextResponse.json({ error: 'This test has ended.' }, { status: 409 });
    }

    // Grades and completes in one step. When two submits race, only the one
    // that actually completed the test awards XP.
    const { completed, correct } = await completeMockTest(testId, studentId);

    if (completed && correct > 0) {
      await addWeeklyXP(studentId, correct * MOCK_TEST_XP_PER_CORRECT)
        .catch((err) => logError('[mock-tests/submit] addWeeklyXP', err));
    }

    if (!completed) {
      // Lost the race: either the other request completed it (fine) or the
      // child ended it at the same moment.
      const now = await prisma.mockTest.findUnique({ where: { id: testId }, select: { status: true } });
      if (!now || now.status !== 'completed') {
        return NextResponse.json({ error: 'This test has ended.' }, { status: 409 });
      }
    }

    return NextResponse.json({ testId });
  } catch (err) {
    logError('[mock-tests submit POST]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
