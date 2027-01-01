import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
const requestSpeech = vi.fn();
vi.mock('@/lib/speech/sarvamServer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/speech/sarvamServer')>()),
  requestSpeech: (...a: unknown[]) => requestSpeech(...a),
}));

import { logError } from '@/lib/logger';
import { GET, POST } from '@/app/api/voice/tts/route';

const PROVIDER_TEXT = 'Invalid api-subscription-key for account acme-123';
const savedKey = process.env.SARVAM_API_KEY;
let kid = 0;

beforeEach(() => {
  vi.clearAllMocks();
  kid += 1;
  who.mockResolvedValue(`kid-tts-${kid}`);
  process.env.SARVAM_API_KEY = 'test-key';
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (savedKey === undefined) delete process.env.SARVAM_API_KEY;
  else process.env.SARVAM_API_KEY = savedKey;
});

describe('/api/voice/tts keeps the provider\u2019s own words out of the browser', () => {
  it('POST: a refused request answers with a plain line only', async () => {
    requestSpeech.mockResolvedValue({ ok: false, detail: PROVIDER_TEXT });
    const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ text: 'Hello there' }) }));
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body).toEqual({ error: 'Voice is unavailable right now.' });
    expect(JSON.stringify(body)).not.toContain('acme');
  });

  it('GET ?check=1: the status is reported, the provider text only logged', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(PROVIDER_TEXT, { status: 403 })));
    const res = await GET(new Request('http://x/api/voice/tts?check=1'));
    const body = await res.json();
    expect(body.check).toMatchObject({ ok: false, status: 403 });
    expect(JSON.stringify(body)).not.toContain('acme');
    expect(vi.mocked(logError).mock.calls.flat().join(' ')).toContain(PROVIDER_TEXT);
  });
});
