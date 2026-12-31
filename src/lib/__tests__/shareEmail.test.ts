import { beforeEach, describe, expect, it, vi } from 'vitest';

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
  NO_PARENT_EMAIL_LINE, canTrySendingEmail, parentEmailFromReply, shareEmailSubtitle,
} from '../shareEmail';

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

describe('POST /api/share/email', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    send.mockResolvedValue({ error: null });
  });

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
    expect(send.mock.calls[0][0].to).toBe('sunita@gmail.com');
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
