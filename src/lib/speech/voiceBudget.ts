// Daily voice limits per child, per India-time day (server only).
//
// Speaking (Sarvam text-to-speech) is billed by the character, so the main
// limit is a CHARACTER budget, not a number of calls: if one chat reply is
// later split into several short requests, the budget still means the same.
// A call ceiling stays on top so a script cannot send endless tiny requests.
//
//   AI_VOICE_DAILY_CHARS    characters spoken a day, shared by POST /api/voice/tts
//                           and the live (not yet stored) lines of GET /api/voice/say
//                                                                  (default 72,000)
//   AI_VOICE_MAX_CHARS      characters in one request; longer text is cut at the
//                           last sentence end before it        (default 1,200, 200 to 2,400)
//   AI_VOICE_DAILY_CALLS    speaking requests a day, both routes  (default 300)
//   AI_VOICE_STT_DAILY_CAP  spoken turns listened to a day (POST /api/voice/stt)
//                                                                  (default 120)
//
// Counted in server memory, like the board coach and the AI helpers: a cold
// start or a second server instance starts its own count, so each figure is a
// ceiling per instance, not an exact number across servers.
//
// The counters take their limits from the child's entitlements
// (src/lib/billing/entitlements.ts). With payments off those are exactly the
// env values read below; a plan can only lower them (the env value is the
// ceiling). AI_VOICE_MAX_CHARS is a per-request size, not an allowance, and
// stays env only.

import { rateLimitHits, recordRateLimitHit } from '@/lib/rateLimit';
import { istDayNumber } from '@/lib/sharedUtils';
import { decideDailyCap, readDailyCap } from '@/lib/llm/dailyCaps';
import type { Entitlements } from '@/lib/billing/entitlements';

export const DEFAULT_VOICE_DAILY_CHARS = 72_000;
export const DEFAULT_VOICE_MAX_CHARS = 1_200;
export const DEFAULT_VOICE_DAILY_CALLS = 300;
export const DEFAULT_VOICE_STT_DAILY_CAP = 120;

/** Sarvam accepts up to 2,500 characters a request on bulbul:v3; keep a margin. */
const MAX_CHARS_CEILING = 2_400;
const MAX_CHARS_FLOOR = 200;
/** A typing slip in the env cannot uncap the budget. */
const DAILY_CHARS_CEILING = 1_000_000;

const DAY_MS = 24 * 60 * 60_000;

/** A whole number from `envValue`, kept within [min, max]; `fallback` when it is not a whole number. */
function readWholeNumber(envValue: string | undefined, fallback: number, min: number, max: number): number {
  if (envValue === undefined) return fallback;
  const text = envValue.trim().replace(/[,_]/g, '');
  if (!/^\d{1,9}$/.test(text)) return fallback;
  return Math.max(min, Math.min(max, parseInt(text, 10)));
}

/** Characters a child may have spoken by Sarvam in one India-time day. */
export function voiceDailyChars(): number {
  return readWholeNumber(process.env.AI_VOICE_DAILY_CHARS, DEFAULT_VOICE_DAILY_CHARS, 0, DAILY_CHARS_CEILING);
}

/** Characters in one speaking request; longer text is trimmed (`trimForSpeech`). */
export function voiceMaxChars(): number {
  return readWholeNumber(process.env.AI_VOICE_MAX_CHARS, DEFAULT_VOICE_MAX_CHARS, MAX_CHARS_FLOOR, MAX_CHARS_CEILING);
}

/** Speaking requests a child may make in one India-time day. */
export function voiceDailyCalls(): number {
  return readDailyCap(process.env.AI_VOICE_DAILY_CALLS, DEFAULT_VOICE_DAILY_CALLS);
}

/** Spoken turns a child may have listened to by Sarvam in one India-time day. */
export function voiceSttDailyCap(): number {
  return readDailyCap(process.env.AI_VOICE_STT_DAILY_CAP, DEFAULT_VOICE_STT_DAILY_CAP);
}

/**
 * `text` cut to at most `max` characters for speaking. A longer text ends at
 * the last sentence end (. ! ? or … followed by a space) before the limit; if
 * there is none, at the last space, so a word is never cut in half. The full
 * text still shows on screen: only the spoken part is shorter.
 */
export function trimForSpeech(text: string, max: number): string {
  if (text.length <= max) return text;
  for (let i = max - 1; i > 0; i--) {
    const ch = text[i];
    if ((ch === '.' || ch === '!' || ch === '?' || ch === '\u2026') && /\s/.test(text[i + 1] ?? ' ')) {
      return text.slice(0, i + 1).trim();
    }
  }
  for (let i = max; i > 0; i--) {
    if (/\s/.test(text[i])) return text.slice(0, i).trim();
  }
  return text.slice(0, max);
}

// ── Counters ────────────────────────────────────────────────────────────────

const charsUsed = new Map<string, number>();

function charsKey(studentId: string, now: number): string {
  return `${studentId}:${istDayNumber(now)}`;
}

/** Forget counts from earlier days, so the map does not grow. */
function pruneOldDays(today: number): void {
  for (const key of Array.from(charsUsed.keys())) {
    const day = Number(key.slice(key.lastIndexOf(':') + 1));
    if (day !== today) charsUsed.delete(key);
  }
}

/**
 * Counts one speaking request for this child today (both routes share it).
 * Returns false, counting nothing, when the day's call ceiling is reached.
 */
export function takeVoiceCall(
  studentId: string,
  ent: Pick<Entitlements, 'voiceCalls'>,
  now: number = Date.now(),
): boolean {
  const key = `voice-calls-day:${studentId}:${istDayNumber(now)}`;
  if (!decideDailyCap(rateLimitHits(key), ent.voiceCalls.daily).allowed) return false;
  recordRateLimitHit(key, DAY_MS);
  return true;
}

/**
 * Reserves `chars` characters of today's speaking budget for this child.
 * Returns false, reserving nothing, when they do not fit in what is left.
 * Give them back with `refundVoiceChars` if the speech is not made.
 */
export function reserveVoiceChars(
  studentId: string,
  chars: number,
  ent: Pick<Entitlements, 'voiceChars'>,
  now: number = Date.now(),
): boolean {
  const n = Math.max(0, Math.ceil(chars));
  const key = charsKey(studentId, now);
  if (!charsUsed.has(key) && charsUsed.size > 5_000) pruneOldDays(istDayNumber(now));
  const used = charsUsed.get(key) ?? 0;
  if (used + n > ent.voiceChars.daily) return false;
  charsUsed.set(key, used + n);
  return true;
}

/** Gives back characters reserved today when Sarvam did not make the speech. */
export function refundVoiceChars(studentId: string, chars: number, now: number = Date.now()): void {
  const key = charsKey(studentId, now);
  const used = charsUsed.get(key);
  if (used === undefined) return;
  charsUsed.set(key, Math.max(0, used - Math.max(0, Math.ceil(chars))));
}

/** Characters this child has had spoken today (for tests and checks). */
export function voiceCharsUsed(studentId: string, now: number = Date.now()): number {
  return charsUsed.get(charsKey(studentId, now)) ?? 0;
}

/**
 * Counts one spoken turn listened to for this child today. Returns false,
 * counting nothing, when the day's cap is reached.
 */
export function takeListenTurn(
  studentId: string,
  ent: Pick<Entitlements, 'listenTurns'>,
  now: number = Date.now(),
): boolean {
  const key = `voice-stt-day:${studentId}:${istDayNumber(now)}`;
  if (!decideDailyCap(rateLimitHits(key), ent.listenTurns.daily).allowed) return false;
  recordRateLimitHit(key, DAY_MS);
  return true;
}
