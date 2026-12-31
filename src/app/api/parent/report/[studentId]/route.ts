import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { loadParentReport } from '@/lib/parentReport/loadReport';
import type { ParentReportData } from '@/lib/parentReport/buildReport';
import { requireParentUnlock } from '@/lib/parent/unlock';

export const dynamic = 'force-dynamic';

// GET /api/parent/report/[studentId]
// A child's progress report for their parent — requires an authenticated parent
// who owns this student (prevents IDOR via guessed studentIds), with the parent
// lock open (src/lib/parent/unlock.ts): a child handed the device must not read
// a brother's or sister's report. 403 { code: 'parent_locked' } while locked.
export async function GET(
  _req: Request,
  { params }: { params: { studentId: string } },
) {
  const { studentId } = params;

  if (!studentId || typeof studentId !== 'string' || studentId.length > 30) {
    return NextResponse.json({ error: 'Invalid studentId' }, { status: 400 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const locked = await requireParentUnlock(session.user.id);
  if (locked) return locked;

  // Ownership check: only the student's parent may view this report.
  const owned = await prisma.student.findFirst({
    where: { id: studentId, parentId: session.user.id, deletedAt: null },
    select: { id: true },
  });
  if (!owned) {
    return NextResponse.json({ error: 'Student not found' }, { status: 404 });
  }

  // Read only: the same stored numbers the child's Progress page shows, plus
  // tests, lessons and flashcards (src/lib/parentReport/).
  let report: ParentReportData | null;
  try {
    report = await loadParentReport(studentId);
  } catch (err) {
    logError('[parent/report]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json({ error: 'Student not found' }, { status: 404 });
  }

  return NextResponse.json(
    report,
    {
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}
