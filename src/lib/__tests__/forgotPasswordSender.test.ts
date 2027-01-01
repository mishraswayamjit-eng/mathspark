// POST /api/auth/forgot-password sends through the mailer, so only from the
// sender address the owner set. No database and nothing is sent: stand-ins.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ parent: { findUnique: vi.fn(), update: vi.fn() } }));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
vi.mock('@/lib/rateLimit', () => ({ checkRateLimit: () => true }));
const send = vi.fn();
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: (...a: unknown[]) => send(...a) } })),
}));

import { POST } from '@/app/api/auth/forgot-password/route';

function ask() {
  return POST(new Request('http://x/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: 'Mum@Example.com' }),
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  db.parent.findUnique.mockResolvedValue({ id: 'p1', name: 'Sunita', deletedAt: null });
  db.parent.update.mockResolvedValue({});
  send.mockResolvedValue({ error: null });
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('forgot-password sender address', () => {
  it('with no sender address set, stores no reset link and sends nothing', async () => {
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    const res = await ask();
    expect(res.status).toBe(500);
    expect(db.parent.findUnique).not.toHaveBeenCalled();
    expect(db.parent.update).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('sends from the configured address', async () => {
    vi.stubEnv('RESEND_FROM_EMAIL', 'MathSpark <hello@owned.example>');
    const res = await ask();
    expect(res.status).toBe(200);
    expect(send.mock.calls[0][0]).toMatchObject({ from: 'MathSpark <hello@owned.example>', to: ['mum@example.com'] });
  });
});
