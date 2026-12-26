import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { logError } from '@/lib/logger';
import { addWeeklyXP } from '@/lib/leaderboard';
import { withVisual } from '@/lib/figures/lookup';
import { completeMockTest, isPastAnswerDeadline, MOCK_TEST_XP_PER_CORRECT } from '@/lib/mockTest';

function safeParseSteps(json: string | null): unknown[] {
  try { return JSON.parse(json ?? '[]'); } catch { return []; }
}

// GET /api/mock-tests/[testId]
export async function GET(
  _req: Request,
  { params }: { params: { testId: string } },
) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { testId } = params;

    const loadTest = () => prisma.mockTest.findUnique({
      where: { id: testId },
      include: {
        responses: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: {
              select: {
                id: true, topicId: true, subTopic: true, nodeId: true, difficulty: true,
                questionText: true, questionLatex: true,
                option1: true, option2: true, option3: true, option4: true,
                correctAnswer: true,
                hint1: true, hint2: true, hint3: true,
                stepByStep: true,
                misconceptionA: true, misconceptionB: true,
                misconceptionC: true, misconceptionD: true,
                source: true,
              },
            },
          },
        },
      },
    });

    let mockTest = await loadTest();

    if (!mockTest) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }

    // Mandatory ownership check
    if (mockTest.studentId !== studentId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // A test whose time (and grace) ran out while nobody was looking is graded
    // now, from the answers saved in time, and comes back completed.
    if (mockTest.status === 'in_progress' && isPastAnswerDeadline(mockTest)) {
      const { completed, correct } = await completeMockTest(testId, studentId);
      if (completed && correct > 0) {
        await addWeeklyXP(studentId, correct * MOCK_TEST_XP_PER_CORRECT)
          .catch((err) => logError('[mock-tests GET] addWeeklyXP', err));
      }
      mockTest = await loadTest();
      if (!mockTest) {
        return NextResponse.json({ error: 'Test not found' }, { status: 404 });
      }
    }

    const isCompleted = mockTest.status === 'completed';

    const serverNow = Date.now();
    const remainingMs = Math.max(0, mockTest.startedAt.getTime() + mockTest.timeLimitMs - serverNow);

    const result = {
      ...mockTest,
      // The clock the test page counts down from: the server's, never the device's.
      serverNow: new Date(serverNow).toISOString(),
      remainingMs,
      responses: mockTest.responses.map((r) => {
        if (!r.question) return { ...r, question: undefined };
        const {
          correctAnswer, stepByStep, misconceptionA, misconceptionB, misconceptionC, misconceptionD,
          hint1, hint2, hint3,
          ...qRest
        } = r.question;
        // Only include correctAnswer, hints, stepByStep, and misconceptions after the test is
        // completed (for the review screen). Figures follow the same rule: the before-answering
        // figure only while the test is in progress, the step figures and computed steps once
        // it is complete.
        return {
          ...r,
          question: isCompleted
            ? withVisual({ ...r.question, stepByStep: safeParseSteps(stepByStep) }, { withSolution: true })
            : withVisual({ ...qRest, stepByStep: [] }, { withSolution: false }),
        };
      }),
    };

    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    logError('[mock-tests GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
