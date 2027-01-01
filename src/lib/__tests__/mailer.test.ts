// The mailer sends only from the sender address the owner set (RESEND_FROM_EMAIL):
// there is no built-in one. Nothing is sent here: the provider is a stand-in.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const send = vi.fn();
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: (...a: unknown[]) => send(...a) } })),
}));

import { logError } from '@/lib/logger';
import { isEmailConfigured, sendEmail, senderAddress } from '../mailer';

const EMAIL = { to: 'mum@example.com', subject: 'Hello', html: '<p>Hi</p>' };

beforeEach(() => {
  vi.clearAllMocks();
  send.mockResolvedValue({ error: null });
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('the sender address', () => {
  it('is whatever RESEND_FROM_EMAIL says', () => {
    vi.stubEnv('RESEND_FROM_EMAIL', '  MathSpark <hello@owned.example>  ');
    expect(senderAddress()).toBe('MathSpark <hello@owned.example>');
  });

  it('has no made-up fallback', () => {
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    expect(senderAddress()).toBeNull();
  });
});

describe('isEmailConfigured', () => {
  it('needs both the API key and the sender address', () => {
    vi.stubEnv('RESEND_API_KEY', 'key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'hello@owned.example');
    expect(isEmailConfigured()).toBe(true);
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    expect(isEmailConfigured()).toBe(false);
    vi.stubEnv('RESEND_FROM_EMAIL', 'hello@owned.example');
    vi.stubEnv('RESEND_API_KEY', '');
    expect(isEmailConfigured()).toBe(false);
  });
});

describe('sendEmail', () => {
  it('refuses kindly, sending nothing, when no sender address is set', async () => {
    vi.stubEnv('RESEND_API_KEY', 'key');
    vi.stubEnv('RESEND_FROM_EMAIL', '');
    expect(await sendEmail('test', EMAIL)).toEqual({ ok: false, reason: 'not_configured' });
    expect(send).not.toHaveBeenCalled();
    const logged = String(vi.mocked(logError).mock.calls[0][0]);
    expect(logged).toContain('RESEND_FROM_EMAIL');
    expect(logged).not.toContain('mum@example.com');
  });

  it('refuses kindly when there is no API key', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('RESEND_FROM_EMAIL', 'hello@owned.example');
    expect(await sendEmail('test', EMAIL)).toEqual({ ok: false, reason: 'not_configured' });
    expect(send).not.toHaveBeenCalled();
  });

  it('sends from the configured address', async () => {
    vi.stubEnv('RESEND_API_KEY', 'key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'MathSpark <hello@owned.example>');
    expect(await sendEmail('test', EMAIL)).toEqual({ ok: true });
    expect(send.mock.calls[0][0]).toMatchObject({ from: 'MathSpark <hello@owned.example>', to: ['mum@example.com'] });
    expect(JSON.stringify(send.mock.calls[0][0])).not.toContain('mathspark.app');
  });
});
