import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
vi.mock('@/lib/topicCache', () => ({
  getTopicsCached: vi.fn().mockResolvedValue([{ id: 'ch06', name: 'Factors & Multiples' }]),
}));
vi.mock('@/lib/student/streakData', () => ({ loadStreakAttempts: vi.fn().mockResolvedValue([]) }));
const sendEmail = vi.fn();
const configured = vi.fn();
vi.mock('@/lib/mailer', () => ({
  sendEmail: (...a: unknown[]) => sendEmail(...a),
  isEmailConfigured: () => configured(),
  publicBaseUrl: () => 'https://app.test',
}));
const chapterCounts = vi.fn();
vi.mock('@/lib/student/nodeCounts', () => ({ loadGradeAnswerCounts: (...a: unknown[]) => chapterCounts(...a) }));
const token = vi.fn();
vi.mock('@/lib/weeklyReport/unsubscribeToken', () => ({ makeUnsubscribeToken: () => token() }));

import { prisma } from '@/lib/__mocks__/db';
import { POST } from '@/app/api/share/progress/route';
import { SHARED_ENOUGH_TODAY_LINE, noteParentEmailChanged } from '@/lib/shareEmailGuard';
import {
  PROGRESS_LIMIT_LINE, PROGRESS_NEW_EMAIL_LINE, PROGRESS_NOTHING_YET_LINE, PROGRESS_NOT_NOW_LINE,
  PROGRESS_NOT_SET_UP_LINE, PROGRESS_NO_EMAIL_LINE, PROGRESS_OPTED_OUT_LINE, PROGRESS_SENT_LINE,
  PROGRESS_SIGN_IN_LINE, PROGRESS_SLOW_DOWN_LINE, progressReplyLine,
} from '@/lib/shareProgress';

const UNKIND = /error|failed|wrong|incorrect/i;

let n = 0;
let kidId = '';
let address = '';

function student(over: Record<string, unknown> = {}) {
  return {
    id: kidId, name: 'asha', weeklyReportOptOut: false, parentEmail: null,
    // A child added from the parent dashboard: the address is the parent account's.
    parent: { email: address, deletedAt: null, emailVerifiedAt: null },
    ...over,
  };
}

function weekOf(count: number) {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    isCorrect: i % 3 !== 0,
    createdAt: new Date(now - i * 60_000),
    question: { topicId: 'ch06' },
  }));
}

function send(body: unknown = {}) {
  return POST(new Request('http://x/api/share/progress', { method: 'POST', body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.clearAllMocks();
  n += 1;
  kidId = `kid-progress-${n}`;
  address = `parent${n}@example.com`;
  who.mockResolvedValue(kidId);
  configured.mockReturnValue(true);
  token.mockReturnValue('tok');
  sendEmail.mockResolvedValue({ ok: true });
  prisma.student.findUnique.mockResolvedValue(student());
  prisma.attempt.findMany.mockResolvedValue(weekOf(9));
  prisma.progress.findMany.mockResolvedValue([]);
});

describe('POST /api/share/progress', () => {
  it('sends the week to the parent account email and never names the address', async () => {
    const res = await send();
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ sent: true, message: PROGRESS_SENT_LINE });
    expect(text).not.toContain(address);
    expect(text).not.toContain('@');

    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [context, email] = sendEmail.mock.calls[0];
    expect(context).toBe('share/progress');
    expect(email.to).toBe(address);
    // Counted numbers only: 9 answers, 6 right, one topic.
    expect(email.html).toContain('asked us to send you this');
    expect(email.html).toContain('6 of the 9 answers were right');
    expect(email.html).toContain('Factors');
    expect(email.subject).toContain('asha');
    // The parent account link, and a working unsubscribe link.
    expect(email.html).toContain(`https://app.test/parent/${kidId}`);
    expect(email.headers['List-Unsubscribe']).toContain('tok');
  });

  it('lists a Grade 5 week by chapter, as the parent report does', async () => {
    prisma.student.findUnique.mockResolvedValue(student({ grade: 5 }));
    const now = Date.now();
    prisma.attempt.findMany.mockResolvedValue([
      { isCorrect: true, createdAt: new Date(now - 60_000), question: { topicId: 'grade5', subTopic: 'Fractions', nodeId: 'gr5_fractions' } },
      { isCorrect: false, createdAt: new Date(now - 120_000), question: { topicId: 'grade5', subTopic: 'Percentage', nodeId: 'gr5_percentage' } },
    ]);
    chapterCounts.mockResolvedValue({ overall: { attempted: 2, correct: 1 }, byNode: {} });
    const res = await send();
    expect((await res.json()).sent).toBe(true);
    expect(chapterCounts).toHaveBeenCalledWith(kidId, 5);
    const html = sendEmail.mock.calls[0][1].html;
    expect(html).toContain('Fractions');
    expect(html).toContain('Percentage &amp; Money');
    expect(html).not.toContain('Grade 5');
  });

  it('uses the sign-up address for a child who signed up alone', async () => {
    prisma.student.findUnique.mockResolvedValue(student({ parent: null, parentEmail: address }));
    const res = await send();
    expect((await res.json()).sent).toBe(true);
    expect(sendEmail.mock.calls[0][1].to).toBe(address);
    expect(sendEmail.mock.calls[0][1].html).toContain('/auth/parent-link/request');
  });

  it('with no email on record, says what to do and sends nothing', async () => {
    prisma.student.findUnique.mockResolvedValue(student({ parent: null, parentEmail: null }));
    const res = await send();
    expect(await res.json()).toEqual({ sent: false, message: PROGRESS_NO_EMAIL_LINE });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('when email is not set up (no mail key), a kind line and nothing sent', async () => {
    configured.mockReturnValue(false);
    const res = await send();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: false, message: PROGRESS_NOT_SET_UP_LINE });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('with no secret for the unsubscribe link, the same kind line', async () => {
    token.mockReturnValue(null);
    expect((await (await send()).json()).message).toBe(PROGRESS_NOT_SET_UP_LINE);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('respects a grown-up who unsubscribed', async () => {
    prisma.student.findUnique.mockResolvedValue(student({ weeklyReportOptOut: true }));
    expect((await (await send()).json()).message).toBe(PROGRESS_OPTED_OUT_LINE);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('with nothing practised this week, asks for a few questions first (not counted)', async () => {
    prisma.attempt.findMany.mockResolvedValue([]);
    for (let i = 0; i < 4; i++) {
      expect((await (await send()).json()).message).toBe(PROGRESS_NOTHING_YET_LINE);
    }
    expect(sendEmail).not.toHaveBeenCalled();
    prisma.attempt.findMany.mockResolvedValue(weekOf(3));
    expect((await (await send()).json()).sent).toBe(true);
  });

  it('sends at most 3 a day per child, then a kind line', async () => {
    for (let i = 0; i < 3; i++) expect((await (await send()).json()).sent).toBe(true);
    const res = await send();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ sent: false, message: PROGRESS_LIMIT_LINE });
    expect(sendEmail).toHaveBeenCalledTimes(3);
  });

  it('shares the per-address daily cap with the share sheet', async () => {
    // Three children of one grown-up, one send each, then a fourth child.
    for (let i = 0; i < 3; i++) {
      who.mockResolvedValue(`${kidId}-sib-${i}`);
      expect((await (await send()).json()).sent).toBe(true);
    }
    who.mockResolvedValue(`${kidId}-sib-3`);
    const res = await send();
    expect(res.status).toBe(429);
    expect((await res.json()).message).toBe(SHARED_ENOUGH_TODAY_LINE);
    expect(sendEmail).toHaveBeenCalledTimes(3);
  });

  it('waits a day after the parent email was changed, unless it is the proved parent account email', async () => {
    noteParentEmailChanged(kidId);
    let res = await send();
    expect(res.status).toBe(429);
    expect((await res.json()).message).toBe(PROGRESS_NEW_EMAIL_LINE);
    expect(sendEmail).not.toHaveBeenCalled();

    prisma.student.findUnique.mockResolvedValue(student({
      parent: { email: address, deletedAt: null, emailVerifiedAt: new Date() },
    }));
    res = await send();
    expect((await res.json()).sent).toBe(true);
  });

  it('when the provider refuses, a kind line', async () => {
    sendEmail.mockResolvedValue({ ok: false, reason: 'failed' });
    const res = await send();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ sent: false, message: PROGRESS_NOT_NOW_LINE });
  });

  it('slows down a burst of taps', async () => {
    prisma.attempt.findMany.mockResolvedValue([]);
    for (let i = 0; i < 5; i++) await send();
    const res = await send();
    expect(res.status).toBe(429);
    expect((await res.json()).message).toBe(PROGRESS_SLOW_DOWN_LINE);
  });

  it('needs a signed-in child and an object body', async () => {
    who.mockResolvedValue(null);
    expect((await send()).status).toBe(401);
    who.mockResolvedValue(kidId);
    expect((await send([1, 2])).status).toBe(400);
    expect(prisma.student.findUnique).not.toHaveBeenCalled();
  });

  it('every line the child can see is kind and names no address', () => {
    for (const line of [
      PROGRESS_SENT_LINE, PROGRESS_NO_EMAIL_LINE, PROGRESS_NOT_SET_UP_LINE, PROGRESS_LIMIT_LINE,
      PROGRESS_NOTHING_YET_LINE, PROGRESS_OPTED_OUT_LINE, PROGRESS_NEW_EMAIL_LINE, PROGRESS_NOT_NOW_LINE,
      PROGRESS_SLOW_DOWN_LINE, PROGRESS_SIGN_IN_LINE, SHARED_ENOUGH_TODAY_LINE,
    ]) {
      expect(line).not.toMatch(UNKIND);
      expect(line).not.toContain('@');
    }
  });
});

describe('progressReplyLine', () => {
  it('shows the server line, and calls it sent only for a 2xx that says so', () => {
    expect(progressReplyLine(200, { sent: true, message: 'Sent to your grown-up!' }))
      .toEqual({ sent: true, message: 'Sent to your grown-up!' });
    expect(progressReplyLine(502, { sent: true, message: 'x' }).sent).toBe(false);
  });

  it('falls back to kind lines', () => {
    expect(progressReplyLine(401, { error: 'Unauthorized' }).message).toBe(PROGRESS_SIGN_IN_LINE);
    expect(progressReplyLine(429, null).message).toBe(PROGRESS_SLOW_DOWN_LINE);
    expect(progressReplyLine(500, { error: 'Internal server error' }).message).toBe(PROGRESS_NOT_NOW_LINE);
    expect(progressReplyLine(400, 'nope').message).toBe(PROGRESS_NOT_NOW_LINE);
  });
});
