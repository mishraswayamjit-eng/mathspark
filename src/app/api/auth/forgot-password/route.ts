import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { escapeHtml } from '@/lib/emailReport';
import { Resend } from 'resend';
import { SITE_URL } from '@/lib/siteUrl';

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown';
  if (!checkRateLimit(`forgot:${ip}`, 5, 60_000)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  // Validate API key upfront
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    logError('[forgot-password] RESEND_API_KEY is not configured');
    return NextResponse.json({ error: 'Email service is not configured.' }, { status: 500 });
  }

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const { email } = validateBody<{ email: string }>(body, { email: 'string' });
    if (!email?.trim()) {
      return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
    }
    if (email.length > 254) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
    }

    const emailClean = email.toLowerCase().trim();
    // Per-address cap so many IPs together cannot flood one parent's inbox or keep
    // replacing their reset link. Same answer as success, so it reveals nothing.
    if (!checkRateLimit(`forgot-email:${emailClean}`, 3, 60 * 60_000)) {
      return NextResponse.json({ ok: true });
    }
    const parent = await prisma.parent.findUnique({ where: { email: emailClean } });

    // Always return success to prevent email enumeration. Soft-deleted
    // accounts are treated as not-found so we don't email reset links to
    // closed accounts.
    if (!parent || parent.deletedAt) {
      return NextResponse.json({ ok: true });
    }

    const rawToken  = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiry    = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.parent.update({
      where: { id: parent.id },
      data:  { resetToken: tokenHash, resetTokenExpiry: expiry },
    });

    // Send raw token in email link; only the hash is stored in DB
    const baseUrl = process.env.NEXTAUTH_URL ?? SITE_URL;
    const link    = `${baseUrl}/auth/reset-password?token=${rawToken}`;

    // Lazy init — avoids crash during Next.js build-time page collection
    const resend = new Resend(apiKey);
    const { error: sendError } = await resend.emails.send({
      from:    'MathSpark <noreply@mathspark.app>',
      to:      [emailClean],
      subject: 'Reset your MathSpark password',
      html: `
        <p>Hi ${escapeHtml(parent.name)},</p>
        <p>Click the link below to reset your password. The link expires in 1 hour.</p>
        <p><a href="${link}" style="background:#58CC02;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Reset Password</a></p>
        <p>If you didn't request this, ignore this email.</p>
      `,
    });

    if (sendError) {
      logError('[forgot-password] Resend error:', sendError);
      return NextResponse.json({ error: 'Failed to send reset email. Please try again.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[forgot-password] Unexpected error:', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
