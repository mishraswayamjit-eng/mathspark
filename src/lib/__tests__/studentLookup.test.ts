import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  parent: { findUnique: vi.fn() },
  student: { findMany: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));

import { GET } from '@/app/api/student/lookup/route';

const UNKIND = /error|failed|wrong|incorrect/i;

let n = 0;
let ip = '';
beforeEach(() => {
  vi.clearAllMocks();
  n += 1;
  ip = `10.0.0.${n}`;
  db.parent.findUnique.mockResolvedValue(null);
  db.student.findMany.mockResolvedValue([]);
});

function lookup(email: string, fromIp = ip) {
  return GET(new Request(`http://x/api/student/lookup?email=${encodeURIComponent(email)}`, {
    headers: { 'x-forwarded-for': fromIp },
  }));
}

describe('GET /api/student/lookup', () => {
  it('lists only the id and first name of each child, as the picker draws them', async () => {
    db.parent.findUnique.mockResolvedValue({ id: 'p1', deletedAt: null, children: [{ id: 's1', name: 'Asha' }] });
    db.student.findMany.mockResolvedValue([{ id: 's1', name: 'Asha' }, { id: 's2', name: 'Ravi' }]);
    const res = await lookup(' Mum@Example.com ');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ children: [{ id: 's1', name: 'Asha' }, { id: 's2', name: 'Ravi' }] });
    // Only those two fields are ever read.
    expect(db.parent.findUnique.mock.calls[0][0].select.children.select).toEqual({ id: true, name: true });
    expect(db.student.findMany.mock.calls[0][0].select).toEqual({ id: true, name: true });
  });

  it('answers an unknown email, a removed parent and a parent with no children the same way', async () => {
    const replies: Array<{ status: number; body: unknown }> = [];
    const cases = [
      null,
      { id: 'p2', deletedAt: new Date(), children: [{ id: 's9', name: 'Hidden' }] },
      { id: 'p3', deletedAt: null, children: [] },
    ];
    for (let i = 0; i < cases.length; i++) {
      db.parent.findUnique.mockResolvedValue(cases[i]);
      const res = await lookup(`case${n}-${i}@example.com`, `${ip}-${i}`);
      replies.push({ status: res.status, body: await res.json() });
    }
    for (const r of replies) expect(r).toEqual({ status: 200, body: { children: [] } });
  });

  it('limits lookups of one email to 5 in 10 minutes, whatever the IP, with a kind line', async () => {
    const email = `target${n}@example.com`;
    for (let i = 0; i < 5; i++) {
      expect((await lookup(email, `${ip}-a${i}`)).status).toBe(200);
    }
    const res = await lookup(email.toUpperCase(), `${ip}-a9`);
    expect(res.status).toBe(429);
    const { error } = await res.json() as { error: string };
    expect(error).not.toMatch(UNKIND);
    // Another email is not held up.
    expect((await lookup(`other${n}@example.com`, `${ip}-b`)).status).toBe(200);
  });

  it('keeps the per-IP limit of 3 a minute', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await lookup(`ip${n}-${i}@example.com`)).status).toBe(200);
    }
    expect((await lookup(`ip${n}-x@example.com`)).status).toBe(429);
  });
});
