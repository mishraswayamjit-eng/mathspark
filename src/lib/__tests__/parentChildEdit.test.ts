import { beforeEach, describe, expect, it, vi } from 'vitest';

// The parent's "Edit" (name, grade) and "Set PIN" on PATCH /api/parent/children/[childId].
// No database: prisma, the parent session and the rate limiter are mocked.

const updateMany = vi.fn();
vi.mock('@/lib/db', () => ({ prisma: { student: { updateMany: (...a: unknown[]) => updateMany(...a) } } }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
// The parent lock is open in these tests; parentUnlock.test.ts covers the lock itself.
vi.mock('@/lib/parent/unlock', () => ({
  requireParentUnlock: vi.fn().mockResolvedValue(null),
  isParentUnlocked: vi.fn().mockResolvedValue(true),
}));
const session = vi.fn();
vi.mock('next-auth', () => ({ getServerSession: () => session() }));
const allow = vi.fn();
vi.mock('@/lib/rateLimit', () => ({ checkRateLimit: (...a: unknown[]) => allow(...a) }));

import { PATCH } from '@/app/api/parent/children/[childId]/route';
import { CHILD_GRADES, isChildGrade, parseChildEdit } from '../parent/childEdit';

function patch(body: unknown, childId = 'kid-1') {
  const req = new Request('http://localhost/api/parent/children/' + childId, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return PATCH(req, { params: { childId } });
}

describe('parseChildEdit', () => {
  it('keeps a trimmed name and a grade the parent can pick', () => {
    expect(parseChildEdit({ name: '  meera ', grade: 5 })).toEqual({ ok: true, edit: { name: 'meera', grade: 5 } });
    expect(parseChildEdit({ grade: 9 })).toEqual({ ok: true, edit: { grade: 9 } });
    expect(parseChildEdit({ name: 'Arjun' })).toEqual({ ok: true, edit: { name: 'Arjun' } });
  });

  it('cuts a long name to 60 characters', () => {
    const r = parseChildEdit({ name: 'a'.repeat(80) });
    expect(r.ok && r.edit.name?.length).toBe(60);
  });

  it('turns down a blank name, a grade outside 2 to 9, and an empty edit', () => {
    expect(parseChildEdit({ name: '   ' }).ok).toBe(false);
    for (const g of [1, 10, 4.5, 0, -3, Number.NaN]) expect(parseChildEdit({ grade: g }).ok).toBe(false);
    expect(parseChildEdit({}).ok).toBe(false);
    expect(parseChildEdit({ name: null, grade: null }).ok).toBe(false);
  });

  it('offers the same grades as adding a child', () => {
    expect(CHILD_GRADES).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(isChildGrade(2)).toBe(true);
    expect(isChildGrade('4')).toBe(false);
  });
});

describe('PATCH /api/parent/children/[childId]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.mockResolvedValue({ user: { id: 'parent-1' } });
    allow.mockReturnValue(true);
    updateMany.mockResolvedValue({ count: 1 });
  });

  it('changes the name and grade of the parent\'s own child only', async () => {
    const res = await patch({ name: ' Meera ', grade: 6 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, name: 'Meera', grade: 6 });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'kid-1', parentId: 'parent-1', deletedAt: null },
      data: { name: 'Meera', grade: 6 },
    });
    expect(allow).toHaveBeenCalledWith('edit-child:parent-1', 20, 3_600_000);
  });

  it('says not found for a child of another parent (or one removed)', async () => {
    updateMany.mockResolvedValue({ count: 0 });
    const res = await patch({ grade: 4 });
    expect(res.status).toBe(404);
  });

  it('needs a signed-in parent', async () => {
    session.mockResolvedValue(null);
    const res = await patch({ name: 'Meera' });
    expect(res.status).toBe(401);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('is rate limited', async () => {
    allow.mockReturnValue(false);
    const res = await patch({ name: 'Meera' });
    expect(res.status).toBe(429);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('turns down bad bodies without touching the database', async () => {
    for (const body of [{ name: 5 }, { grade: '5' }, { grade: 12 }, { name: '  ' }, {}, [], 'not json']) {
      const res = await patch(body);
      expect(res.status).toBe(400);
    }
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('never lets an edit change anything but the name and grade', async () => {
    await patch({ name: 'Meera', parentId: 'parent-2', deletedAt: null, pinHash: 'x' });
    expect(updateMany.mock.calls[0][0].data).toEqual({ name: 'Meera' });
  });

  it('turns down a bad child id', async () => {
    const res = await patch({ name: 'Meera' }, 'x'.repeat(51));
    expect(res.status).toBe(400);
  });

  it('still sets a PIN on its own path and rate limit', async () => {
    const res = await patch({ pin: '1234' });
    expect(res.status).toBe(200);
    expect(allow).toHaveBeenCalledWith('set-child-pin:parent-1', 10, 3_600_000);
    const call = updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: 'kid-1', parentId: 'parent-1', deletedAt: null });
    expect(Object.keys(call.data)).toEqual(['pinHash']);
    expect(call.data.pinHash).not.toBe('1234');
  });

  it('turns down a PIN that is not 4 digits, or mixed with an edit', async () => {
    expect((await patch({ pin: '12a4' })).status).toBe(400);
    expect((await patch({ pin: 1234 })).status).toBe(400);
    expect((await patch({ pin: '1234', name: 'Meera' })).status).toBe(400);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
