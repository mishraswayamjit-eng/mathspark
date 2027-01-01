import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { isPastAnswerDeadline } from '@/lib/mockTest';
import { logError } from '@/lib/logger';

// PATCH /api/mock-tests/[testId]/response
// Body: { questionNumber, selectedAnswer?, flagged?, additionalTimeMs? }
export async function PATCH(
  req: Request,
  { params }: { params: { testId: string } },
) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // Each answer, flag and time update is one call. A child answering as fast
    // as they can tap stays far below 120 a minute.
    if (!checkRateLimit(`mock-tests-response:${studentId}`, 120, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Try again in a moment.' }, { status: 429 });
    }

    const { testId } = params;
    const body = await req.json();
    const { questionNumber, flagged, additionalTimeMs } = validateBody<{
      questionNumber: number;
      flagged?: boolean;
      additionalTimeMs?: number;
    }>(
      body,
      { questionNumber: 'number', flagged: 'boolean?', additionalTimeMs: 'number?' },
    );
    // selectedAnswer can be a string (A-D) or null (deselect) — handle separately
    const selectedAnswer: string | null | undefined = body.selectedAnswer === null
      ? null
      : typeof body.selectedAnswer === 'string' ? body.selectedAnswer : undefined;

    if (!questionNumber) {
      return NextResponse.json({ error: 'questionNumber required' }, { status: 400 });
    }
    if (selectedAnswer !== undefined && selectedAnswer !== null && !['A', 'B', 'C', 'D'].includes(selectedAnswer)) {
      return NextResponse.json({ error: 'selectedAnswer must be A, B, C, or D' }, { status: 400 });
    }

    // Verify test exists, is in progress, and belongs to student
    const mockTest = await prisma.mockTest.findUnique({
      where: { id: testId },
      select: { status: true, studentId: true, startedAt: true, timeLimitMs: true },
    });
    if (!mockTest) {
      return NextResponse.json({ error: 'Test not found' }, { status: 404 });
    }
    if (mockTest.studentId !== studentId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (mockTest.status !== 'in_progress') {
      return NextResponse.json({ error: 'Test already completed' }, { status: 409 });
    }
    // The time limit is kept here, not only in the browser: once the time (and
    // its grace) is up, nothing more is saved.
    if (isPastAnswerDeadline(mockTest)) {
      return NextResponse.json({ error: 'Time is up for this test.', timeUp: true }, { status: 409 });
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    if (selectedAnswer !== undefined) {
      updateData.selectedAnswer = selectedAnswer; // null clears the answer
      updateData.answeredAt = selectedAnswer !== null ? new Date() : null;
    }
    if (flagged !== undefined) {
      updateData.flagged = flagged;
    }
    // Validate questionNumber is a positive integer
    if (typeof questionNumber !== 'number' || questionNumber < 1) {
      return NextResponse.json({ error: 'Invalid questionNumber' }, { status: 400 });
    }

    // Split into two operations: regular fields + atomic time increment
    if (Object.keys(updateData).length > 0) {
      await prisma.mockTestResponse.updateMany({
        where: { mockTestId: testId, questionNumber },
        data: updateData,
      });
    }

    // Atomic time increment — avoids race condition with concurrent PATCHes
    if (additionalTimeMs !== undefined && additionalTimeMs > 0) {
      await prisma.mockTestResponse.updateMany({
        where: { mockTestId: testId, questionNumber },
        data: { timeTakenMs: { increment: additionalTimeMs } },
      });
    }

    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[mock-tests PATCH response]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
