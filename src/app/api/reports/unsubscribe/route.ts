import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, clientIpFromForwardedFor } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { readUnsubscribeToken } from '@/lib/weeklyReport/unsubscribeToken';

export const dynamic = 'force-dynamic';

// POST /api/reports/unsubscribe
// Turns the weekly email off (or back on) with the signed token from the email.
// No login. Two callers:
//   - the unsubscribe page: JSON body { token: string; resubscribe?: boolean }
//   - a mail app's own "Unsubscribe" button (RFC 8058): the token is in the
//     query string (?token=...) and the body is a form, not JSON.
// The choice covers every child whose weekly email goes to the same parent
// (same parent account, or the same typed parent email), so one click is enough
// for a family.
// → { ok: true, subscribed: boolean }, or 400 when the token is not valid.
export async function POST(req: Request) {
  const ip = clientIpFromForwardedFor(req.headers.get('x-forwarded-for'));
  if (!checkRateLimit(`report-unsubscribe:${ip}`, 30, 15 * 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  try {
    let token: string | null = new URL(req.url).searchParams.get('token');
    let resubscribe = false;
    if ((req.headers.get('content-type') ?? '').includes('application/json')) {
      let raw: unknown;
      try {
        raw = await req.json();
      } catch {
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
      }
      const body = validateBody<{ token?: string; resubscribe?: boolean }>(
        raw, { token: 'string?', resubscribe: 'boolean?' },
      );
      if (body.token) token = body.token;
      resubscribe = body.resubscribe === true;
    }

    const studentId = readUnsubscribeToken(token);
    if (!studentId) {
      return NextResponse.json({ error: 'This unsubscribe link is not valid.' }, { status: 400 });
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, parentId: true, parentEmail: true },
    });
    // A child that no longer exists has nothing to send: the answer is still "done".
    if (student) {
      const family = student.parentId
        ? { parentId: student.parentId }
        : student.parentEmail
          ? { parentId: null, parentEmail: { equals: student.parentEmail, mode: 'insensitive' as const } }
          : null;
      await prisma.student.updateMany({
        where: family ? { OR: [{ id: student.id }, family] } : { id: student.id },
        data: { weeklyReportOptOut: !resubscribe },
      });
    }
    return NextResponse.json({ ok: true, subscribed: resubscribe });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[reports/unsubscribe]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
