import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { passwordProblem } from '@/lib/passwordRules';
import { logError } from '@/lib/logger';
import { escapeHtml } from '@/lib/emailReport';
import { publicBaseUrl, sendEmail } from '@/lib/mailer';
import { newEmailToken, parentEmailProofRequired, VERIFY_LINK_TTL_MS } from '@/lib/parentAccount';

/**
 * Emails the "confirm your email" link. False when it could not be sent (not
 * set up, or the provider refused it); sendEmail logs why, without the address.
 * The sender is RESEND_FROM_EMAIL (src/lib/mailer.ts); there is no built-in one.
 */
async function sendConfirmEmail(email: string, name: string, rawToken: string): Promise<boolean> {
  const link = `${publicBaseUrl()}/auth/login?verify=${rawToken}`;
  const sent = await sendEmail('auth/register', {
    to:      email,
    subject: 'Confirm your MathSpark email',
    html: `
        <p>Hi ${escapeHtml(name)},</p>
        <p>Please confirm this is your email: open the link below and sign in with the password you chose. The link works for 24 hours.</p>
        <p><a href="${link}" style="background:#58CC02;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Confirm and sign in</a></p>
        <p>If you didn't make a MathSpark account, ignore this email: nobody can sign in with this address until it is confirmed.</p>
      `,
  });
  return sent.ok;
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown';
  if (!checkRateLimit(`register:${ip}`, 5, 60_000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  try {
    const { name, email, password, phone } = validateBody<{
      name: string; email: string; password: string; phone?: string;
    }>(body, { name: 'string', email: 'string', password: 'string', phone: 'string?' });

    if (!name.trim() || !email.trim() || !password) {
      return NextResponse.json({ error: 'Name, email and password are required.' }, { status: 400 });
    }

    const emailClean = email.toLowerCase().trim();
    if (emailClean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
    }
    const problem = passwordProblem(password);
    if (problem) {
      return NextResponse.json({ error: problem }, { status: 400 });
    }

    const existing = await prisma.parent.findUnique({ where: { email: emailClean } });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    // While email can be sent (parentEmailProofRequired), the account cannot sign
    // in until the email is proven (src/lib/auth.ts): a one-time link goes to the
    // address, and the parent signs in from it. The token shares the reset
    // columns, so it also works as a reset link (both only prove control of the
    // inbox). Without email (stop-gap) there is no link: the page signs the
    // parent straight in, and the address stays unproven.
    const confirmEmail = parentEmailProofRequired();
    const confirm = confirmEmail ? newEmailToken() : null;
    const passwordHash = await bcrypt.hash(password, 12);
    const parent = await prisma.parent.create({
      data: {
        name:         name.trim().slice(0, 100),
        email:        emailClean,
        passwordHash,
        phone:        phone?.trim().slice(0, 20) || null,
        ...(confirm && {
          resetToken:       confirm.hash,
          resetTokenExpiry: new Date(Date.now() + VERIFY_LINK_TTL_MS),
        }),
      },
    });

    const emailSent = confirm ? await sendConfirmEmail(emailClean, parent.name, confirm.raw) : false;
    return NextResponse.json(
      { id: parent.id, name: parent.name, email: parent.email, confirmEmail, emailSent },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[auth/register]', err);
    return NextResponse.json({ error: "We couldn't finish that. Please try again." }, { status: 500 });
  }
}
