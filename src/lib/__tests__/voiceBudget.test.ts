import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
const requestSpeech = vi.fn();
vi.mock('@/lib/speech/sarvamServer', async (orig) => ({
  ...(await orig<typeof import('@/lib/speech/sarvamServer')>()),
  requestSpeech: (...a: unknown[]) => requestSpeech(...a),
}));
vi.mock('@/lib/speech/voiceSign', () => ({ verifySpeechSig: () => true }));

import {
  DEFAULT_VOICE_DAILY_CALLS,
  DEFAULT_VOICE_DAILY_CHARS,
  DEFAULT_VOICE_MAX_CHARS,
  DEFAULT_VOICE_STT_DAILY_CAP,
  reserveVoiceChars,
  refundVoiceChars,
  takeListenTurn,
  trimForSpeech,
  voiceCharsUsed,
  voiceDailyCalls,
  voiceDailyChars,
  voiceMaxChars,
  voiceSttDailyCap,
} from '@/lib/speech/voiceBudget';
import { entitlementsFor } from '@/lib/billing/entitlements';
import { readCapCeilings } from '@/lib/billing/loadEntitlements';

/** The child's entitlements with payments off: today's env caps. */
const today = () => entitlementsFor({ payments: 'off' }, readCapCeilings());
import { POST as tts } from '@/app/api/voice/tts/route';
import { GET as say } from '@/app/api/voice/say/route';
import { POST as stt } from '@/app/api/voice/stt/route';
import { VOICE_CACHE_VERSION } from '@/lib/speech/voices';

const ENV = [
  'AI_VOICE_DAILY_CHARS', 'AI_VOICE_MAX_CHARS', 'AI_VOICE_DAILY_CALLS', 'AI_VOICE_STT_DAILY_CAP',
  'SARVAM_API_KEY', 'SARVAM_STT_ENABLED',
];
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

let kid = 0;
let me = '';
beforeEach(() => {
  vi.clearAllMocks();
  kid += 1;
  me = `kid-voice-${kid}`;
  who.mockResolvedValue(me);
  process.env.SARVAM_API_KEY = 'test-key';
  requestSpeech.mockResolvedValue({ ok: true, audio: Buffer.alloc(400).toString('base64'), mime: 'audio/mpeg' });
});

function ttsRequest(text: string): Request {
  return new Request('http://x/api/voice/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}

describe('voice limit settings', () => {
  it('has the owner\u2019s defaults and follows its env settings', () => {
    for (const k of ENV.slice(0, 4)) delete process.env[k];
    expect(voiceDailyChars()).toBe(DEFAULT_VOICE_DAILY_CHARS);
    expect(DEFAULT_VOICE_DAILY_CHARS).toBe(72_000);
    expect(voiceMaxChars()).toBe(DEFAULT_VOICE_MAX_CHARS);
    expect(DEFAULT_VOICE_MAX_CHARS).toBe(1_200);
    expect(voiceDailyCalls()).toBe(DEFAULT_VOICE_DAILY_CALLS);
    expect(voiceSttDailyCap()).toBe(DEFAULT_VOICE_STT_DAILY_CAP);
    expect(DEFAULT_VOICE_STT_DAILY_CAP).toBe(120);
    process.env.AI_VOICE_DAILY_CHARS = '50,000';
    expect(voiceDailyChars()).toBe(50_000);
    process.env.AI_VOICE_MAX_CHARS = '9999';
    expect(voiceMaxChars()).toBe(2_400);      // never past what Sarvam accepts
    process.env.AI_VOICE_MAX_CHARS = '5';
    expect(voiceMaxChars()).toBe(200);
    process.env.AI_VOICE_MAX_CHARS = 'lots';
    expect(voiceMaxChars()).toBe(1_200);
  });
});

describe('trimForSpeech', () => {
  it('leaves short text alone', () => {
    expect(trimForSpeech('Half of 10 is 5.', 100)).toBe('Half of 10 is 5.');
  });

  it('ends at the last sentence end before the limit', () => {
    const text = 'First one. Second one is here! Third goes on and on and on.';
    expect(trimForSpeech(text, 40)).toBe('First one. Second one is here!');
  });

  it('does not take a decimal point for a sentence end', () => {
    const text = 'So 2.5 plus 1.5 makes 4 and that is the answer we want';
    const out = trimForSpeech(text, 20);
    expect(out).toBe('So 2.5 plus 1.5');
    expect(text.startsWith(out)).toBe(true);
  });

  it('never cuts a word in half when there is no sentence end', () => {
    const out = trimForSpeech('numerator denominator fraction', 15);
    expect(out).toBe('numerator');
  });
});

describe('the daily character budget', () => {
  it('reserves, refuses past the budget, refunds, and starts again the next India-time day', () => {
    process.env.AI_VOICE_DAILY_CHARS = '1000';
    const day = Date.parse('2026-12-31T12:00:00Z');
    expect(reserveVoiceChars('kid-b', 600, today(), day)).toBe(true);
    expect(reserveVoiceChars('kid-b', 500, today(), day)).toBe(false);
    expect(voiceCharsUsed('kid-b', day)).toBe(600);
    refundVoiceChars('kid-b', 200, day);
    expect(reserveVoiceChars('kid-b', 500, today(), day)).toBe(true);
    expect(reserveVoiceChars('kid-c', 1000, today(), day)).toBe(true);   // another child has their own budget
    // 19:00 UTC is 00:30 the next day in India.
    expect(reserveVoiceChars('kid-b', 900, today(), Date.parse('2026-12-31T19:00:00Z'))).toBe(true);
  });
});

describe('POST /api/voice/tts', () => {
  it('speaks a long text only up to the last sentence end before the limit', async () => {
    process.env.AI_VOICE_MAX_CHARS = '200';
    const sentence = 'This is one sentence of a long reply from Sparky. ';
    const res = await tts(ttsRequest(sentence.repeat(10)));
    expect(res.status).toBe(200);
    const spoken = requestSpeech.mock.calls[0][0] as string;
    expect(spoken.length).toBeLessThanOrEqual(200);
    expect(spoken.endsWith('.')).toBe(true);
    expect(voiceCharsUsed(me)).toBe(spoken.length);
  });

  it('answers 429 once the day\u2019s characters are spent, and does not call Sarvam', async () => {
    process.env.AI_VOICE_DAILY_CHARS = '30';
    expect((await tts(ttsRequest('Twenty characters ok'))).status).toBe(200);
    const res = await tts(ttsRequest('Another line of twenty'));
    expect(res.status).toBe(429);
    expect(requestSpeech).toHaveBeenCalledTimes(1);
  });

  it('gives the characters back when Sarvam fails', async () => {
    requestSpeech.mockResolvedValueOnce({ ok: false, detail: 'busy' });
    expect((await tts(ttsRequest('Hello there'))).status).toBe(502);
    expect(voiceCharsUsed(me)).toBe(0);
  });

  it('keeps a call ceiling, shared with /api/voice/say', async () => {
    process.env.AI_VOICE_DAILY_CALLS = '2';
    expect((await tts(ttsRequest('One.'))).status).toBe(200);
    const url = `http://x/api/voice/say?k=${VOICE_CACHE_VERSION}&v=warm&s=calm&t=Two.&g=sig`;
    expect((await say(new Request(url))).status).toBe(200);
    expect((await tts(ttsRequest('Three.'))).status).toBe(429);
  });
});

describe('GET /api/voice/say', () => {
  it('counts a line it makes against the same character budget', async () => {
    const url = `http://x/api/voice/say?k=${VOICE_CACHE_VERSION}&v=warm&s=calm&t=${encodeURIComponent('Half of 10 is 5.')}&g=sig`;
    expect((await say(new Request(url))).status).toBe(200);
    expect(voiceCharsUsed(me)).toBe('Half of 10 is 5.'.length);
  });

  it('answers 429 when the line does not fit in what is left today', async () => {
    process.env.AI_VOICE_DAILY_CHARS = '5';
    const url = `http://x/api/voice/say?k=${VOICE_CACHE_VERSION}&v=warm&s=calm&t=${encodeURIComponent('Half of 10 is 5.')}&g=sig`;
    expect((await say(new Request(url))).status).toBe(429);
    expect(requestSpeech).not.toHaveBeenCalled();
  });
});

describe('POST /api/voice/stt', () => {
  it('has a daily cap and answers 503 at it, so the app listens with the browser', async () => {
    process.env.SARVAM_STT_ENABLED = 'on';
    process.env.AI_VOICE_STT_DAILY_CAP = '1';
    expect(takeListenTurn(me, today())).toBe(true);
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(10)], { type: 'audio/webm' }), 'speech.webm');
    const res = await stt(new Request('http://x/api/voice/stt', { method: 'POST', body: form }));
    expect(res.status).toBe(503);
  });
});
