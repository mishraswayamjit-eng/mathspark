import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { parseExamGoal } from '@/lib/parentLink/examGoal';
import { requireParentUnlock } from '@/lib/parent/unlock';

export const dynamic = 'force-dynamic';

function validChildId(childId: unknown): childId is string {
  return typeof childId === 'string' && childId.length > 0 && childId.length <= 50;
}

// GET /api/parent/children/[childId]/goal
// → { examDate: "YYYY-MM-DD" | null, targetScore: number | null }
// Only for the parent the child is linked to, with the parent lock open (it sits
// on the report, which is the grown-up area: src/lib/parent/unlock.ts).
export async function GET(_req: Request, { params }: { params: { childId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;
  if (!validChildId(params.childId)) {
    return NextResponse.json({ error: 'Invalid child ID' }, { status: 400 });
  }
  try {
    const child = await prisma.student.findFirst({
      where: { id: params.childId, parentId: session.user.id, deletedAt: null },
      select: { examDate: true, targetScore: true },
    });
    if (!child) return NextResponse.json({ error: 'Child not found' }, { status: 404 });
    return NextResponse.json({
      examDate: child.examDate ? child.examDate.toISOString().slice(0, 10) : null,
      targetScore: child.targetScore,
    });
  } catch (err) {
    logError('[parent/children/goal GET]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}

// POST /api/parent/children/[childId]/goal
// body: { examDate?: "YYYY-MM-DD" | "" , targetScore?: number | null }
// The owning parent sets (or clears) the child's exam date and target score.
// Both are existing columns on Student that the child can also set in their profile.
// → { ok: true, examDate, targetScore }   403 { code: 'parent_locked' } while locked
export async function POST(req: Request, { params }: { params: { childId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;
  if (!checkRateLimit(`set-child-goal:${session.user.id}`, 30, 3_600_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }
  if (!validChildId(params.childId)) {
    return NextResponse.json({ error: 'Invalid child ID' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const body = validateBody<{ examDate?: string; targetScore?: number }>(
      rawBody,
      { examDate: 'string?', targetScore: 'number?' },
    );
    const goal = parseExamGoal(body, new Date());
    if (!goal.ok) return NextResponse.json({ error: goal.problem }, { status: 400 });

    // updateMany enforces ownership in the same statement as the change.
    const { count } = await prisma.student.updateMany({
      where: { id: params.childId, parentId: session.user.id, deletedAt: null },
      data: { examDate: goal.examDate, targetScore: goal.targetScore },
    });
    if (count === 0) return NextResponse.json({ error: 'Child not found' }, { status: 404 });

    return NextResponse.json({
      ok: true,
      examDate: goal.examDate ? goal.examDate.toISOString().slice(0, 10) : null,
      targetScore: goal.targetScore,
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[parent/children/goal POST]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
