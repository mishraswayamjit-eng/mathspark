import { NextResponse } from 'next/server';
import { prisma, USABLE_QUESTION_FILTER, aiSourceFilter } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { readDiagnosticToken } from '@/lib/diagnosticToken';
import { logError } from '@/lib/logger';

// POST /api/diagnostic/check
// Server-side grading for diagnostic questions (onboarding quiz).
// Body: { questionId: string, selected: 'A'|'B'|'C'|'D', token: string }
// `token` is the diagnosticToken /api/diagnostic returned: only a question it
// lists (one this visitor was actually served) is graded, so this public route
// can never be used to read the answer to any other question, such as one on
// an open mock test.
export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    if (!checkRateLimit(`diagnostic-check:${ip}`, 20, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { questionId, selected, token } = validateBody<{
      questionId: string;
      selected: string;
      token: string;
    }>(await req.json(), { questionId: 'string', selected: 'string', token: 'string' });

    if (!questionId || questionId.length > 100) {
      return NextResponse.json({ error: 'questionId required' }, { status: 400 });
    }
    if (['A', 'B', 'C', 'D'].indexOf(selected) === -1) {
      return NextResponse.json({ error: 'selected must be A, B, C, or D' }, { status: 400 });
    }

    const served = await readDiagnosticToken(token);
    if (served.indexOf(questionId) === -1) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // Same pool rules as the diagnostic itself.
    const question = await prisma.question.findFirst({
      where: { id: questionId, ...USABLE_QUESTION_FILTER, ...aiSourceFilter() },
      select: { correctAnswer: true },
    });

    if (!question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    return NextResponse.json({
      isCorrect: selected === question.correctAnswer,
      correctAnswer: question.correctAnswer,
    });
  } catch (err) {
    if (err instanceof ValidationError || err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }
    logError('[diagnostic/check]', err);
    return NextResponse.json({ error: 'Check failed' }, { status: 500 });
  }
}
