// The one place that hands an email to the provider (Resend).
//
// Email is optional: with no RESEND_API_KEY nothing is sent, one line is
// logged, and the caller carries on (a child's sign-up must never fail because
// email is not set up). Addresses and message bodies are never logged.

import { Resend } from 'resend';
import { logError } from '@/lib/logger';
import { SITE_URL } from '@/lib/siteUrl';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  headers?: Record<string, string>;
}

export type SendResult = { ok: true } | { ok: false; reason: 'not_configured' | 'failed' };

export function isEmailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

/** The address links in emails start with (no trailing slash). */
export function publicBaseUrl(): string {
  return (process.env.NEXTAUTH_URL || SITE_URL).replace(/\/+$/, '');
}

function fromAddress(): string {
  return process.env.RESEND_FROM_EMAIL ?? 'MathSpark <noreply@mathspark.app>';
}

/** Sends one email. Never throws. `context` names the caller in the log. */
export async function sendEmail(context: string, email: OutgoingEmail): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    logError(`[${context}] email is not set up (RESEND_API_KEY); nothing was sent`);
    return { ok: false, reason: 'not_configured' };
  }
  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: fromAddress(),
      to: [email.to],
      subject: email.subject,
      html: email.html,
      ...(email.headers ? { headers: email.headers } : {}),
    });
    if (error) {
      // The provider's error name only: its message can repeat the address.
      logError(`[${context}] the email provider refused the message`, error.name);
      return { ok: false, reason: 'failed' };
    }
    return { ok: true };
  } catch (err) {
    logError(`[${context}] sending email failed`, err instanceof Error ? err.name : 'unknown');
    return { ok: false, reason: 'failed' };
  }
}
