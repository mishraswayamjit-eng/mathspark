import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
vi.mock('@/lib/topicCache', () => ({ getTopicsCached: vi.fn().mockResolvedValue([]) }));
vi.mock('@/lib/student/streakData', () => ({ loadStreakAttempts: vi.fn().mockResolvedValue([]) }));

import { prisma } from '@/lib/__mocks__/db';
import { GET as getProfile } from '@/app/api/profile/route';
import { PATCH } from '@/app/api/student/route';
import {
  PARENT_EMAIL_LOCKED_LINE, childMayAddParentEmail, maskEmail, parentContactView, parentEmailOnRecord,
  type ParentEmailRow,
} from '@/lib/parentEmail';

const UNKIND = /error|failed|wrong|incorrect/i;

const PARENT_CREATED: ParentEmailRow = {
  // A child added from the parent dashboard: no Student.parentEmail at all.
  parentEmail: null,
  parent: { email: 'Sunita.Rao@Gmail.com', deletedAt: null },
};
const SIGNED_UP_ALONE: ParentEmailRow = { parentEmail: 'dad@example.com', parent: null };
const NO_EMAIL: ParentEmailRow = { parentEmail: null, parent: null };

describe('the parent email on record', () => {
  it('is the parent account email for a child added from the parent dashboard', () => {
    expect(parentEmailOnRecord(PARENT_CREATED)).toBe('sunita.rao@gmail.com');
  });

  it('prefers the parent account over the address typed at sign-up', () => {
    expect(parentEmailOnRecord({ parentEmail: 'old@example.com', parent: { email: 'mum@example.com', deletedAt: null } }))
      .toBe('mum@example.com');
  });

  it('falls back to the sign-up address when the child signed up alone or the account was closed', () => {
    expect(parentEmailOnRecord(SIGNED_UP_ALONE)).toBe('dad@example.com');
    expect(parentEmailOnRecord({ parentEmail: 'dad@example.com', parent: { email: 'x@example.com', deletedAt: new Date() } }))
      .toBe('dad@example.com');
  });

  it('is null when there is none, and only then may the child add one', () => {
    expect(parentEmailOnRecord(NO_EMAIL)).toBeNull();
    expect(parentEmailOnRecord({ parentEmail: '  ', parent: null })).toBeNull();
    expect(childMayAddParentEmail(NO_EMAIL)).toBe(true);
    expect(childMayAddParentEmail({ parentEmail: null, parent: { email: 'x@example.com', deletedAt: new Date() } })).toBe(true);
    expect(childMayAddParentEmail(PARENT_CREATED)).toBe(false);
    expect(childMayAddParentEmail(SIGNED_UP_ALONE)).toBe(false);
  });
});

describe('maskEmail', () => {
  it('keeps the first letter and the domain, and never tells the length', () => {
    expect(maskEmail('sunita@gmail.com')).toBe('s•••••@gmail.com');
    expect(maskEmail('s@gmail.com')).toBe('s•••••@gmail.com');
    expect(maskEmail('averyveryverylongname@example.in')).toBe('a•••••@example.in');
  });

  it('shows nothing useful for something that is not an address', () => {
    expect(maskEmail('nonsense')).toBe('•••••');
    expect(maskEmail('@x.com')).toBe('•••••');
    expect(maskEmail('a@')).toBe('•••••');
  });

  it('is what the profile sends, never the full address', () => {
    const view = parentContactView(PARENT_CREATED);
    expect(view).toEqual({ email: 's•••••@gmail.com', byParentAccount: true, canAdd: false });
    expect(parentContactView(SIGNED_UP_ALONE)).toEqual({ email: 'd•••••@example.com', byParentAccount: false, canAdd: false });
    expect(parentContactView(NO_EMAIL)).toEqual({ email: null, byParentAccount: false, canAdd: true });
  });
});

// ── GET /api/profile ──────────────────────────────────────────────────────────

function profileRow(over: Partial<ParentEmailRow> = {}) {
  return {
    id: 'kid', name: 'Asha', displayName: null, grade: 5, avatarColor: '#3B82F6',
    createdAt: new Date('2026-12-01'), currentLeagueTier: 1, totalLifetimeXP: 0, currentStreak: 0,
    longestStreak: 0, totalDaysPracticed: 0, examName: null, examDate: null, dailyGoalMins: 20,
    trialExpiresAt: null, badges: '[]', subscription: null,
    ...PARENT_CREATED,
    ...over,
  };
}

describe('GET /api/profile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.progress.findMany.mockResolvedValue([]);
    prisma.attempt.findMany.mockResolvedValue([]);
    prisma.attempt.count.mockResolvedValue(0);
  });

  it('shows the parent account email (partly hidden) for a child added by a parent', async () => {
    who.mockResolvedValue('kid-profile-1');
    prisma.student.findUnique.mockResolvedValue(profileRow());
    const res = await getProfile();
    expect(res.status).toBe(200);
    const text = await res.text();
    const body = JSON.parse(text);
    expect(body.parentContact).toEqual({ email: 's•••••@gmail.com', byParentAccount: true, canAdd: false });
    // The full address never leaves the server, in any field.
    expect(text.toLowerCase()).not.toContain('sunita');
    expect(body.student).not.toHaveProperty('parentEmail');
    expect(body.student).not.toHaveProperty('parent');
    // It reads the parent account as well as the child's own column.
    const select = prisma.student.findUnique.mock.calls[0][0].select;
    expect(select.parentEmail).toBe(true);
    expect(select.parent).toEqual({ select: { email: true, deletedAt: true } });
  });

  it('falls back to the sign-up address, and offers adding one only when there is none', async () => {
    who.mockResolvedValue('kid-profile-2');
    prisma.student.findUnique.mockResolvedValue(profileRow(SIGNED_UP_ALONE));
    let body = await (await getProfile()).json();
    expect(body.parentContact).toEqual({ email: 'd•••••@example.com', byParentAccount: false, canAdd: false });

    prisma.student.findUnique.mockResolvedValue(profileRow(NO_EMAIL));
    body = await (await getProfile()).json();
    expect(body.parentContact).toEqual({ email: null, byParentAccount: false, canAdd: true });
  });
});

// ── PATCH /api/student: parentEmail from a child session ───────────────────────

let kid = 0;
function patch(body: unknown) {
  return PATCH(new Request('http://x/api/student', { method: 'PATCH', body: JSON.stringify(body) }));
}

describe('PATCH /api/student parentEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    kid += 1;
    who.mockResolvedValue(`kid-pe-${kid}`);
    prisma.student.update.mockResolvedValue({});
  });

  it('refuses a change when the child belongs to a parent account', async () => {
    prisma.student.findUnique.mockResolvedValue(PARENT_CREATED);
    const res = await patch({ parentEmail: 'someone@else.com' });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe(PARENT_EMAIL_LOCKED_LINE);
    expect(body.error).not.toMatch(UNKIND);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it('refuses a change when the child signed up alone with an email', async () => {
    prisma.student.findUnique.mockResolvedValue(SIGNED_UP_ALONE);
    const res = await patch({ parentEmail: 'new@example.com' });
    expect(res.status).toBe(403);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it('refuses the whole save when a change to the email rides along with other fields', async () => {
    prisma.student.findUnique.mockResolvedValue(PARENT_CREATED);
    const res = await patch({ name: 'Asha', parentEmail: 'new@example.com' });
    expect(res.status).toBe(403);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it('never clears it', async () => {
    const res = await patch({ parentEmail: '  ' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).not.toMatch(UNKIND);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it('lets a child with no email at all add one', async () => {
    prisma.student.findUnique.mockResolvedValue(NO_EMAIL);
    const res = await patch({ parentEmail: ' Mum@Example.com ' });
    expect(res.status).toBe(200);
    expect(prisma.student.update.mock.calls[0][0]).toEqual({
      where: { id: `kid-pe-${kid}` },
      data: { parentEmail: 'mum@example.com' },
    });
  });

  it('lets a child add one when the parent account was closed and none is stored', async () => {
    prisma.student.findUnique.mockResolvedValue({ parentEmail: null, parent: { email: 'x@example.com', deletedAt: new Date() } });
    const res = await patch({ parentEmail: 'mum@example.com' });
    expect(res.status).toBe(200);
  });

  it('still checks the address a child adds', async () => {
    prisma.student.findUnique.mockResolvedValue(NO_EMAIL);
    const res = await patch({ parentEmail: 'not an email' });
    expect(res.status).toBe(400);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });

  it('leaves saves without parentEmail alone (no extra read)', async () => {
    const res = await patch({ name: 'Asha' });
    expect(res.status).toBe(200);
    expect(prisma.student.findUnique).not.toHaveBeenCalled();
  });
});
