import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';

// A child changing their own grade (PATCH /api/student, src/lib/student/gradeChange.ts):
// never for a child linked to a parent account; with their own PIN for a child
// who signed up alone. No database: prisma and the child session are mocked.

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));

import { prisma } from '@/lib/__mocks__/db';
import { PATCH } from '@/app/api/student/route';
import {
  GRADE_BY_GROWN_UP_CODE, GRADE_GROWN_UP_LINE, GRADE_LOCKED_LINE, GRADE_ON_ITS_OWN_LINE, GRADE_OWN_PIN_LINE,
  GRADE_PIN_LINE, GRADE_PIN_NOT_RIGHT_LINE,
} from '@/lib/student/gradeChange';

const UNKIND = /error|failed|wrong|incorrect/i;
const PIN = '2468';
const PIN_HASH = bcrypt.hashSync(PIN, 4);
/** The not-linked condition the conditional write carries (same as the parent email's). */
const NOT_LINKED = { OR: [{ parentId: null }, { parent: { is: { deletedAt: { not: null } } } }] };

const LINKED = { parentEmail: null, parent: { email: 'sunita@example.com', deletedAt: null }, pinHash: PIN_HASH };
const ALONE = { parentEmail: 'dad@example.com', parent: null, pinHash: PIN_HASH };
const CLOSED_ACCOUNT = { parentEmail: 'dad@example.com', parent: { email: 'x@example.com', deletedAt: new Date() }, pinHash: PIN_HASH };

let kid = 0;
function patch(body: unknown) {
  return PATCH(new Request('http://x/api/student', { method: 'PATCH', body: JSON.stringify(body) }));
}
function wrote() {
  return prisma.student.update.mock.calls.length + prisma.student.updateMany.mock.calls.length > 0;
}

describe('PATCH /api/student grade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    kid += 1;
    who.mockResolvedValue(`kid-grade-${kid}`);
    prisma.student.update.mockResolvedValue({});
    prisma.student.updateMany.mockResolvedValue({ count: 1 });
  });

  it('refuses a child linked to a parent account, kindly, and changes nothing', async () => {
    prisma.student.findUnique.mockResolvedValue(LINKED);
    const res = await patch({ grade: 7, focusTopics: [], confidentTopics: [] });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({ error: GRADE_LOCKED_LINE, code: GRADE_BY_GROWN_UP_CODE });
    expect(body.error).not.toMatch(UNKIND);
    expect(wrote()).toBe(false);
  });

  it('still refuses a linked child who sends the right PIN', async () => {
    prisma.student.findUnique.mockResolvedValue(LINKED);
    const res = await patch({ grade: 7, currentPin: PIN });
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(GRADE_LOCKED_LINE);
    expect(wrote()).toBe(false);
  });

  it('asks a child who signed up alone for their PIN', async () => {
    prisma.student.findUnique.mockResolvedValue(ALONE);
    const res = await patch({ grade: 6 });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: GRADE_PIN_LINE, requiresCurrentPin: true });
    expect(wrote()).toBe(false);
  });

  it('turns down a PIN that does not match, kindly', async () => {
    prisma.student.findUnique.mockResolvedValue(ALONE);
    for (const currentPin of ['1357', '24680', 'abcd']) {
      const res = await patch({ grade: 6, currentPin });
      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error).toBe(GRADE_PIN_NOT_RIGHT_LINE);
      expect(body.error).not.toMatch(UNKIND);
    }
    expect(wrote()).toBe(false);
  });

  it('with the right PIN, changes it in one write that holds only while the child is still not linked', async () => {
    prisma.student.findUnique.mockResolvedValue(ALONE);
    const res = await patch({ grade: 6, currentPin: PIN, focusTopics: [], confidentTopics: [] });
    expect(res.status).toBe(200);
    expect(prisma.student.update).not.toHaveBeenCalled();
    expect(prisma.student.updateMany.mock.calls[0][0]).toEqual({
      where: { id: `kid-grade-${kid}`, deletedAt: null, ...NOT_LINKED },
      data: { grade: 6, focusTopics: '[]', confidentTopics: '[]' },
    });
  });

  it('treats a closed parent account as signed up alone', async () => {
    prisma.student.findUnique.mockResolvedValue(CLOSED_ACCOUNT);
    expect((await patch({ grade: 6, currentPin: PIN })).status).toBe(200);
  });

  it('refuses when the child was linked between the check and the write', async () => {
    prisma.student.findUnique.mockResolvedValue(ALONE);
    prisma.student.updateMany.mockResolvedValue({ count: 0 });
    const res = await patch({ grade: 6, currentPin: PIN });
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(GRADE_LOCKED_LINE);
  });

  it('a child without a PIN on record cannot change it', async () => {
    prisma.student.findUnique.mockResolvedValue({ ...ALONE, pinHash: null });
    const res = await patch({ grade: 6, currentPin: PIN });
    expect(res.status).toBe(403);
    expect(wrote()).toBe(false);
  });

  it('counts every PIN try: after 8 in 15 minutes even the right PIN waits', async () => {
    prisma.student.findUnique.mockResolvedValue(ALONE);
    for (let i = 0; i < 8; i++) {
      expect((await patch({ grade: 6, currentPin: '0000' })).status).toBe(403);
    }
    const res = await patch({ grade: 6, currentPin: PIN });
    expect(res.status).toBe(429);
    expect((await res.json()).error).not.toMatch(UNKIND);
    expect(wrote()).toBe(false);
  });

  it('will not ride along with a PIN or parent email change', async () => {
    prisma.student.findUnique.mockResolvedValue(ALONE);
    for (const extra of [{ pin: '1111' }, { parentEmail: 'new@example.com' }]) {
      const res = await patch({ grade: 6, currentPin: PIN, ...extra });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(GRADE_ON_ITS_OWN_LINE);
    }
    expect(wrote()).toBe(false);
  });

  it('still checks the grade itself first', async () => {
    for (const grade of [1, 10, 4.5]) {
      expect((await patch({ grade, currentPin: PIN })).status).toBe(400);
    }
    expect(prisma.student.findUnique).not.toHaveBeenCalled();
    expect(wrote()).toBe(false);
  });

  it('leaves other saves alone (no extra read, a plain write)', async () => {
    const res = await patch({ dailyGoalMins: 30 });
    expect(res.status).toBe(200);
    expect(prisma.student.findUnique).not.toHaveBeenCalled();
    expect(prisma.student.update).toHaveBeenCalledTimes(1);
  });

  it('tells the child the truth about who can change it, in kind words', () => {
    expect(GRADE_GROWN_UP_LINE).toMatch(/grown-up/);
    expect(GRADE_OWN_PIN_LINE).toMatch(/PIN/);
    for (const line of [
      GRADE_GROWN_UP_LINE, GRADE_OWN_PIN_LINE, GRADE_LOCKED_LINE, GRADE_PIN_LINE, GRADE_PIN_NOT_RIGHT_LINE, GRADE_ON_ITS_OWN_LINE,
    ]) {
      expect(line).not.toMatch(UNKIND);
    }
  });
});
