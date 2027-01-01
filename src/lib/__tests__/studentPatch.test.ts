import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));

import { prisma } from '@/lib/__mocks__/db';
import { PATCH } from '@/app/api/student/route';

let kid = 0;
function patch(body: unknown) {
  return PATCH(new Request('http://x/api/student', { method: 'PATCH', body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.clearAllMocks();
  kid += 1;
  who.mockResolvedValue(`kid-patch-${kid}`);
  prisma.student.update.mockResolvedValue({});
});

describe('PATCH /api/student collects nothing CLAUDE.md rule 8 leaves out', () => {
  it('never stores a city or a parent WhatsApp number', async () => {
    const res = await patch({ name: 'Asha', city: 'Pune', parentWhatsApp: '+91 98765 43210' });
    expect(res.status).toBe(200);
    expect(prisma.student.update.mock.calls[0][0].data).toEqual({ name: 'Asha' });
  });

  it('has nothing to save when only those were sent', async () => {
    const res = await patch({ city: 'Pune', parentWhatsApp: '12345' });
    expect(res.status).toBe(400);
    expect(prisma.student.update).not.toHaveBeenCalled();
  });
});
