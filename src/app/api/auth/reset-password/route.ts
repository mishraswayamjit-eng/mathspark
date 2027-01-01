import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { passwordProblem } from '@/lib/passwordRules';
import { logError } from '@/lib/logger';

export async function POST(req: Request) {
  // Rate limit: 10 attempts per IP per 15 minutes
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!checkRateLimit(`reset-password:${ip}`, 10, 900_000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait and try again.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { token, password } = validateBody<{ token: string; password: string }>(
      body,
      { token: 'string', password: 'string' },
    );

    // Reset tokens are 64 hex characters; anything else cannot match.
    if (!token || token.length > 128 || !password) {
      return NextResponse.json({ error: 'Token and password are required.' }, { status: 400 });
    }
    const problem = passwordProblem(password);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    // Hash the incoming token to compare against the stored hash
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const parent = await prisma.parent.findFirst({
      where: {
        resetToken:       tokenHash,
        resetTokenExpiry: { gt: new Date() },
      },
    });

    if (!parent) {
      return NextResponse.json({ error: 'Reset link is invalid or has expired.' }, { status: 400 });
    }

    // The link was emailed to this address, so using it proves the parent controls
    // the inbox: the email counts as proven (only the first proof is recorded).
    // The new password also ends every other session of this account
    // (src/lib/parentAccount.ts compares a fingerprint of the password hash).
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.parent.update({
      where: { id: parent.id },
      data:  {
        passwordHash, resetToken: null, resetTokenExpiry: null,
        emailVerifiedAt: parent.emailVerifiedAt ?? new Date(),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[reset-password] Unexpected error:', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
