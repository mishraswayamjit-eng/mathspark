import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
vi.mock('resend', () => ({ Resend: vi.fn() }));

import { prisma } from '@/lib/__mocks__/db';
import { logError } from '@/lib/logger';
import { GET } from '@/app/api/share/email/route';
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

  it('gives the signed-in child their own parent email, and logs nothing', async () => {
    who.mockResolvedValue('kid-1');
    prisma.student.findUnique.mockResolvedValue({ parentEmail: 'mum@example.com' });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ parentEmail: 'mum@example.com' });
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    // Only the signed-in child's own row is read.
    expect(prisma.student.findUnique.mock.calls[0][0]).toEqual({
      where: { id: 'kid-1' },
      select: { parentEmail: true },
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it('says null when there is none on record', async () => {
    who.mockResolvedValue('kid-2');
    prisma.student.findUnique.mockResolvedValue({ parentEmail: null });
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
