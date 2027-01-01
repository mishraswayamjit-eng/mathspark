import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
const send = vi.fn();
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: (...a: unknown[]) => send(...a) } })),
}));

import { prisma } from '@/lib/__mocks__/db';
import { logError } from '@/lib/logger';
import { GET, POST } from '@/app/api/share/email/route';
import {
  EMAIL_NOT_SET_UP_LINE, NO_PARENT_EMAIL_LINE, canTrySendingEmail, parentEmailFromReply, shareEmailSubtitle,
} from '../shareEmail';
import {
  NEW_PARENT_EMAIL_LINE, SHARED_ENOUGH_TODAY_LINE, SHARE_EMAILS_PER_ADDRESS_PER_DAY, noteParentEmailChanged,
} from '../shareEmailGuard';

describe('the "Send via Email" row', () => {
  it('names the parent email on record', () => {
    expect(shareEmailSubtitle('mum@example.com')).toBe('To mum@example.com');
    expect(canTrySendingEmail('mum@example.com')).toBe(true);
  });

  it('while the address is not known yet, still offers to send (the server knows it)', () => {
    expect(shareEmailSubtitle(undefined)).toBe("To your parent's email");
    expect(canTrySendingEmail(undefined)).toBe(true);
  });

  it('with none on record, says what the child can do instead of sending', () => {
    expect(shareEmailSubtitle(null)).toMatch(/Ask a grown-up/);
    expect(canTrySendingEmail(null)).toBe(false);
    expect(NO_PARENT_EMAIL_LINE).toMatch(/For parents/);
  });

  it('never uses the old dead-end wording', () => {
    for (const v of ['a@b.in', null, undefined]) {
      expect(shareEmailSubtitle(v)).not.toMatch(/first/i);
    }
  });

  it('reads the server reply carefully', () => {
    expect(parentEmailFromReply({ parentEmail: 'dad@example.com' })).toBe('dad@example.com');
    expect(parentEmailFromReply({ parentEmail: null })).toBeNull();
    expect(parentEmailFromReply({ parentEmail: '  ' })).toBeNull();
    expect(parentEmailFromReply({ error: 'x' })).toBeUndefined();
    expect(parentEmailFromReply(undefined)).toBeUndefined();
  });
});

describe('GET /api/share/email', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gives the signed-in child their own parent email, partly hidden, and logs nothing', async () => {
    who.mockResolvedValue('kid-1');
    prisma.student.findUnique.mockResolvedValue({ parentEmail: 'mum@example.com', parent: null });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ parentEmail: 'm•••••@example.com' });
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    // Only the signed-in child's own row is read.
    expect(prisma.student.findUnique.mock.calls[0][0]).toEqual({
      where: { id: 'kid-1' },
      select: { parentEmail: true, parent: { select: { email: true, deletedAt: true } } },
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it('uses the parent account email for a child added from the parent dashboard', async () => {
    who.mockResolvedValue('kid-3');
    prisma.student.findUnique.mockResolvedValue({ parentEmail: null, parent: { email: 'sunita@gmail.com', deletedAt: null } });
    expect(await (await GET()).json()).toEqual({ parentEmail: 's•••••@gmail.com' });
  });

  it('says null when there is none on record', async () => {
    who.mockResolvedValue('kid-2');
    prisma.student.findUnique.mockResolvedValue({ parentEmail: null, parent: null });
    const res = await GET();
    expect(await res.json()).toEqual({ parentEmail: null });
  });

  it('gives nothing to a visitor who is not signed in', async () => {
    who.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(prisma.student.findUnique).not.toHaveBeenCalled();
  });
});

// Email is set up (an API key and a sender address) unless a test says otherwise.
function emailSetUp() {
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('RESEND_FROM_EMAIL', 'MathSpark <hello@owned.example>');
}

describe('POST /api/share/email', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    send.mockResolvedValue({ error: null });
    emailSetUp();
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  function share() {
    return POST(new Request('http://x/api/share/email', {
      method: 'POST',
      body: JSON.stringify({ cardType: 'streak', cardData: {} }),
    }));
  }

  it('sends to the parent account email for a child added from the parent dashboard, and does not repeat it', async () => {
    who.mockResolvedValue('kid-post-1');
    prisma.student.findUnique.mockResolvedValue({
      name: 'Asha', currentStreak: 4, totalDaysPracticed: 9,
      parentEmail: null, parent: { email: 'sunita@gmail.com', deletedAt: null },
    });
    const res = await share();
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ success: true });
    expect(text).not.toContain('sunita');
    expect(send.mock.calls[0][0].to).toEqual(['sunita@gmail.com']);
    expect(send.mock.calls[0][0].from).toBe('MathSpark <hello@owned.example>');
  });

  it('with no sender address set, sends nothing and says so kindly', async () => {
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    who.mockResolvedValue('kid-post-3');
    prisma.student.findUnique.mockResolvedValue({
      name: 'Asha', currentStreak: 4, totalDaysPracticed: 9,
      parentEmail: 'mum@example.com', parent: null,
    });
    const res = await share();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe(EMAIL_NOT_SET_UP_LINE);
    expect(body.error).not.toMatch(/error|failed|wrong|incorrect/i);
    expect(send).not.toHaveBeenCalled();
  });

  it('with no address on record, says what the child can do', async () => {
    who.mockResolvedValue('kid-post-2');
    prisma.student.findUnique.mockResolvedValue({
      name: 'Asha', currentStreak: 4, totalDaysPracticed: 9, parentEmail: null, parent: null,
    });
    const res = await share();
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(NO_PARENT_EMAIL_LINE);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('POST /api/share/email guards (shared with "Send my progress")', () => {
  let n = 0;
  let address = '';

  beforeEach(() => {
    vi.clearAllMocks();
    send.mockResolvedValue({ error: null });
    n += 1;
    address = `guard${n}@example.com`;
    emailSetUp();
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  function kid(over: Record<string, unknown> = {}) {
    return {
      name: 'Asha', currentStreak: 4, totalDaysPracticed: 9,
      parentEmail: address, parent: null,
      ...over,
    };
  }

  function share() {
    return POST(new Request('http://x/api/share/email', {
      method: 'POST',
      body: JSON.stringify({ cardType: 'streak', cardData: {} }),
    }));
  }

  it('reads the parent account\'s proof as well as the address', async () => {
    who.mockResolvedValue(`kid-guard-${n}`);
    prisma.student.findUnique.mockResolvedValue(kid());
    await share();
    expect(prisma.student.findUnique.mock.calls[0][0].select.parent).toEqual({
      select: { email: true, deletedAt: true, emailVerifiedAt: true },
    });
  });

  it(`sends at most ${SHARE_EMAILS_PER_ADDRESS_PER_DAY} a day to one address, whichever child sends them`, async () => {
    prisma.student.findUnique.mockResolvedValue(kid());
    for (let i = 0; i < SHARE_EMAILS_PER_ADDRESS_PER_DAY; i++) {
      who.mockResolvedValue(`kid-cap-${n}-${i}`);
      expect((await share()).status).toBe(200);
    }
    who.mockResolvedValue(`kid-cap-${n}-last`);
    const res = await share();
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe(SHARED_ENOUGH_TODAY_LINE);
    expect(body.error).not.toMatch(/error|failed|wrong|incorrect/i);
    expect(send).toHaveBeenCalledTimes(SHARE_EMAILS_PER_ADDRESS_PER_DAY);
  });

  it('a share turned down before sending does not use up the address\'s day', async () => {
    who.mockResolvedValue(`kid-refused-${n}`);
    prisma.student.findUnique.mockResolvedValue(kid());
    for (let i = 0; i < 4; i++) {
      const res = await POST(new Request('http://x/api/share/email', {
        method: 'POST',
        body: JSON.stringify({ cardType: 'badge', cardData: {} }),
      }));
      expect(res.status).toBe(400);
    }
    expect((await share()).status).toBe(200);
  });

  it('waits a day after the child changed the parent email', async () => {
    const id = `kid-cool-${n}`;
    who.mockResolvedValue(id);
    prisma.student.findUnique.mockResolvedValue(kid());
    noteParentEmailChanged(id);
    const res = await share();
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe(NEW_PARENT_EMAIL_LINE);
    expect(send).not.toHaveBeenCalled();
  });

  it('but not when the address is the proved email of the parent account the child belongs to', async () => {
    const id = `kid-proved-${n}`;
    who.mockResolvedValue(id);
    noteParentEmailChanged(id);
    prisma.student.findUnique.mockResolvedValue(kid({
      parentEmail: 'typed@example.com',
      parent: { email: address, deletedAt: null, emailVerifiedAt: new Date() },
    }));
    expect((await share()).status).toBe(200);
    expect(send.mock.calls[0][0].to).toEqual([address]);
  });

  it('never lets the child\'s name form a link in the subject or body', async () => {
    who.mockResolvedValue(`kid-name-${n}`);
    prisma.student.findUnique.mockResolvedValue(kid({ name: 'visit evil.example now' }));
    expect((await share()).status).toBe(200);
    const email = send.mock.calls[0][0];
    expect(email.subject).not.toContain('evil.example');
    expect(email.html).not.toContain('evil.example');
    expect(email.subject).toContain('Your child');
  });

  it('keeps an ordinary name, cut to a safe length', async () => {
    who.mockResolvedValue(`kid-long-${n}`);
    prisma.student.findUnique.mockResolvedValue(kid({ name: 'Asha\nBcc: x ' + 'a'.repeat(60) }));
    expect((await share()).status).toBe(200);
    const email = send.mock.calls[0][0];
    expect(email.subject).not.toMatch(/[\r\n]/);
    expect(email.subject).toContain('Asha Bcc: x');
    expect(email.subject).not.toContain('a'.repeat(31));
  });
});
