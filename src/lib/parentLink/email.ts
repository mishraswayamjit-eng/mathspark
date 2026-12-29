// The email that carries the parent link. Pure: text in, HTML out.
//
// The same words go to every address, whether or not a parent account already
// exists for it, so the email itself never says which is the case.

import { escapeHtml } from '@/lib/emailReport';
import { joinNames } from './decide';

export function buildParentLinkEmail(input: { childNames: string[]; link: string }): { subject: string; html: string } {
  const names = joinNames(input.childNames);
  const safeNames = escapeHtml(names);
  const link = escapeHtml(input.link);
  const subject = `See how ${names} is doing on MathSpark`;
  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px 0;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
  <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border:2px solid #1d2a4d;border-radius:16px;">
    <tr><td style="padding:28px 28px 8px;">
      <h1 style="margin:0 0 12px;font-size:22px;color:#1d2a4d;">Set up your parent account</h1>
      <p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#1d2a4d;">
        <strong>${safeNames}</strong> has started practising maths on MathSpark, and this address was given as the parent email.
      </p>
      <p style="margin:0 0 20px;font-size:16px;line-height:1.6;color:#1d2a4d;">
        Open the link below to set up your parent account and see how ${safeNames} is doing. If you already have a parent account, the link will ask you to sign in.
      </p>
      <p style="margin:0 0 20px;">
        <a href="${link}" style="display:inline-block;background:#4f46e5;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:12px;">Set up my parent account</a>
      </p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#5d6b8c;">
        The link works once and for three days. If it has run out, you can ask for a new one from the parent sign-in page.
      </p>
    </td></tr>
    <tr><td style="padding:16px 28px 24px;border-top:1px solid #d3deee;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:#5d6b8c;">
        If you don't know this child, you can ignore this email. Nothing is shared with anyone until the link is opened.
      </p>
    </td></tr>
  </table>
</td></tr></table>
</body>
</html>`;
  return { subject, html };
}
