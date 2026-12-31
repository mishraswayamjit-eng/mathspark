// "Send my progress to my grown-up" (POST /api/share/progress): the limits and
// every line the child can see. The email itself is the weekly report
// (src/lib/emailReport.ts), built from counted numbers only: no model call.
//
// Pure: no database. Safe for server and client code.

import { istDayNumber } from '@/lib/sharedUtils';

/** Sends per child per India-time day (in server memory, like the other limits). */
export const PROGRESS_SENDS_PER_DAY = 3;

/** The key the daily count is kept under. A new key each India-time day. */
export function progressSendDayKey(studentId: string, now: number = Date.now()): string {
  return `share-progress-day:${studentId}:${istDayNumber(now)}`;
}

// ── Lines (kind, never a fault message; never the address) ───────────────────

export const PROGRESS_SENT_LINE = 'Sent to your grown-up!';

export const PROGRESS_NO_EMAIL_LINE =
  "There's no grown-up's email yet. Add one in Profile, under For parents.";

export const PROGRESS_NOT_SET_UP_LINE =
  "Sending isn't switched on yet. Show your grown-up your Progress page instead!";

export const PROGRESS_LIMIT_LINE =
  `You've sent your progress ${PROGRESS_SENDS_PER_DAY} times today. You can send it again tomorrow!`;

export const PROGRESS_NOTHING_YET_LINE =
  'Answer a few questions first, then your grown-up will have something to see!';

export const PROGRESS_OPTED_OUT_LINE =
  'Your grown-up asked for fewer emails. Show them your Progress page instead!';

export const PROGRESS_NEW_EMAIL_LINE =
  'Your parent email was changed today, so sending starts again tomorrow.';

export const PROGRESS_NOT_NOW_LINE = "We couldn't send it just now. Please try again in a little while.";

export const PROGRESS_SLOW_DOWN_LINE = 'One moment! Give it a minute, then try again.';

export const PROGRESS_SIGN_IN_LINE = 'Please sign in again, then try once more.';

/** The answer every reply carries. `sent` is true only when the email went out. */
export interface ProgressReply {
  sent: boolean;
  message: string;
}

/** The line to show for a reply from POST /api/share/progress (any status, any body). */
export function progressReplyLine(status: number, body: unknown): ProgressReply {
  if (status === 401) return { sent: false, message: PROGRESS_SIGN_IN_LINE };
  if (body && typeof body === 'object') {
    const b = body as { sent?: unknown; message?: unknown };
    if (typeof b.message === 'string' && b.message.trim()) {
      return { sent: b.sent === true && status >= 200 && status < 300, message: b.message };
    }
  }
  if (status === 429) return { sent: false, message: PROGRESS_SLOW_DOWN_LINE };
  return { sent: false, message: PROGRESS_NOT_NOW_LINE };
}
