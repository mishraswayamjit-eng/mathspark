import { NextResponse } from 'next/server';
import { prisma, USABLE_QUESTION_FILTER, aiSourceFilter } from '@/lib/db';
import { extraTopicKeys } from '@/data/topicTree';
import { isExtraPracticeQuestion } from '@/lib/mockTest';
import { withVisual } from '@/lib/figures/lookup';
import { checkRateLimit } from '@/lib/rateLimit';
import { signDiagnosticToken, readDiagnosticToken } from '@/lib/diagnosticToken';
import { logError } from '@/lib/logger';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

/** The fields a diagnostic question is shown with: no answer, hints, steps or misconceptions. */
const SERVED_SELECT = {
  id: true, topicId: true, subTopic: true, difficulty: true,
  questionText: true, questionLatex: true,
  option1: true, option2: true, option3: true, option4: true,
  source: true,
} as const;

/** Grades whose questions share one DB topic (gradeN) and may hold extra-practice topics. */
function gradeOfTopic(topicId: string): number | null {
  const m = /^grade(\d+)$/.exec(topicId);
  return m ? parseInt(m[1], 10) : null;
}

// GET /api/diagnostic?topicId=&difficulty=Medium&exclude=id1,id2&token=
// Public (the diagnostic runs before sign-up). Returns one question without its
// answer, plus `diagnosticToken`: the signed list of questions served so far,
// which /api/diagnostic/check requires before it grades one.
export async function GET(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    if (!checkRateLimit(`diagnostic:${ip}`, 60, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const topicId   = searchParams.get('topicId');
    const diffParam = searchParams.get('difficulty') ?? 'Medium';
    const difficulty = DIFFICULTIES.indexOf(diffParam) !== -1 ? diffParam : 'Medium';
    const excludeRaw = searchParams.get('exclude') ?? '';
    const served = await readDiagnosticToken(searchParams.get('token'));
    const excludeIds = (excludeRaw ? excludeRaw.split(',').filter(Boolean).slice(0, 50) : []).concat(served);

    if (!topicId || topicId.length > 30) {
      return NextResponse.json({ error: 'topicId required' }, { status: 400 });
    }

    // Same pool rules as practice: usable rows, switched-off sources left out,
    // and (for keyed grades) no extra-practice topics, which are not on the exam.
    const grade = gradeOfTopic(topicId);
    const extraKeys = grade !== null ? extraTopicKeys(grade) : [];
    const baseWhere = {
      topicId,
      id: { notIn: excludeIds },
      ...USABLE_QUESTION_FILTER,
      ...aiSourceFilter(),
    };

    // Ids only, from the whole pool, so the pick is not always among the same first rows.
    const candidates = async (where: typeof baseWhere & { difficulty?: string }) =>
      (await prisma.question.findMany({ where, select: { id: true, subTopic: true } }))
        .filter((q) => !isExtraPracticeQuestion(q.subTopic, extraKeys));

    let pool = await candidates({ ...baseWhere, difficulty });
    // Fallback to any difficulty in this topic
    if (!pool.length) pool = await candidates(baseWhere);

    if (!pool.length) {
      return NextResponse.json({ error: 'No question found' }, { status: 404 });
    }

    const pickedId = pool[Math.floor(Math.random() * pool.length)].id;
    const q = await prisma.question.findUnique({ where: { id: pickedId }, select: SERVED_SELECT });
    if (!q) {
      return NextResponse.json({ error: 'No question found' }, { status: 404 });
    }

    const diagnosticToken = await signDiagnosticToken(served.concat([q.id]));
    // Wording fixes and the before-answering figure only: nothing that gives the answer away.
    const shown = withVisual({ ...q, stepByStep: [] as unknown[] }, { withSolution: false });
    return NextResponse.json(
      { ...shown, hint1: '', hint2: '', hint3: '', diagnosticToken },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    logError('[diagnostic] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
