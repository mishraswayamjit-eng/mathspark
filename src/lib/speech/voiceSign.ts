// SERVER ONLY: reads a server secret. Never import this from a client component.
//
// Signatures for lines GET /api/voice/say may speak.
//
// /api/voice/say stores the audio it makes on the CDN, publicly, for a year, so
// it must only ever speak lines the app itself shows every child (questions,
// hints, steps, lesson lines). The server signs those lines where it hands them
// out; the browser puts the signature on the address (`sayUrl(..., sig)`), and
// the route refuses an address without a valid one. A line with no signature
// (anything the browser composed for itself, the child's name, a chat reply)
// goes to POST /api/voice/tts, which is made for that request only and never
// stored for others.
//
// The key is NEXTAUTH_SECRET, already set on every deployment (it signs the
// student session). With no secret nothing is signed and every line uses POST.

import crypto from 'crypto';
import { normaliseSpeechText, speechKey, SAY_MAX_CHARS, VOICE_CACHE_VERSION } from './voices';
import { questionToSpeech, hintsToSpeech, stepToSpeech, toSpeech, type NarrationQuestion } from './mathToSpeech';

/** Signatures keyed by `speechKey(line)`. */
export type VoiceSigs = Record<string, string>;

function secret(): string {
  return process.env.NEXTAUTH_SECRET || '';
}

/** The signature for one line ('' when it cannot be signed). */
export function signSpeech(text: string): string {
  const key = secret();
  const clean = normaliseSpeechText(text);
  if (!key || !clean || clean.length > SAY_MAX_CHARS) return '';
  return crypto
    .createHmac('sha256', key)
    .update(`say|${VOICE_CACHE_VERSION}|${clean}`)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
    .slice(0, 22);
}

/** True when `sig` is the server's signature for `text`. */
export function verifySpeechSig(text: string, sig: string | null | undefined): boolean {
  if (!sig) return false;
  const expected = signSpeech(text);
  if (!expected || expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

/** Adds the signature for each line to `out` (skipping empty or unsignable lines). */
export function addSpeechSigs(out: VoiceSigs, lines: ReadonlyArray<string | null | undefined>): VoiceSigs {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (typeof line !== 'string') continue;
    const sig = signSpeech(line);
    if (sig) out[speechKey(line)] = sig;
  }
  return out;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/**
 * Signatures for the lines the practice screens read aloud for one served
 * question, worked out with the same functions the browser uses: the question
 * with its choices, and (with the solution) the hints as they are revealed and
 * each step. A line the browser composes differently simply has no signature
 * and is spoken through POST instead, so a mismatch costs a cached copy, never
 * the voice. Returns undefined when nothing could be signed.
 */
export function questionVoiceSigs(
  q: Record<string, unknown>,
  opts: { withSolution: boolean },
): VoiceSigs | undefined {
  const questionText = q.questionText;
  if (!secret() || typeof questionText !== 'string') return undefined;
  const speech = q.speech && typeof q.speech === 'object'
    ? (q.speech as NarrationQuestion['speech'])
    : undefined;
  const narration: NarrationQuestion = {
    questionText,
    questionLatex: typeof q.questionLatex === 'string' ? q.questionLatex : null,
    option1: str(q.option1),
    option2: str(q.option2),
    option3: str(q.option3),
    option4: str(q.option4),
    correctAnswer: str(q.correctAnswer),
    interactionType: typeof q.interactionType === 'string' ? q.interactionType : null,
    speech: speech || null,
  };
  const lines: string[] = [questionToSpeech(narration)];

  if (opts.withSolution) {
    // Hints are read as they are revealed: the first, the first two, all three.
    const hints = [str(q.hint1), str(q.hint2), str(q.hint3)];
    const spokenHints = speech && Array.isArray(speech.hints) ? speech.hints : [];
    const shown: string[] = [];
    const said: string[] = [];
    for (let i = 0; i < 3; i++) {
      if (!hints[i]) break;
      shown.push(hints[i]);
      said.push(typeof spokenHints[i] === 'string' ? spokenHints[i] : '');
      lines.push(hintsToSpeech(shown.slice(), said.slice()));
    }
    // Steps: the authored line where there is one, and the rule-made one.
    if (speech && Array.isArray(speech.steps)) {
      for (let i = 0; i < speech.steps.length; i++) lines.push(str(speech.steps[i]));
    }
    const steps = Array.isArray(q.stepByStep) ? q.stepByStep : [];
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i] as { text?: unknown; latex?: unknown } | null;
      if (!s || typeof s !== 'object' || typeof s.text !== 'string') continue;
      lines.push(stepToSpeech({ step: i + 1, text: s.text, latex: typeof s.latex === 'string' ? s.latex : undefined }));
    }
    // A question with no written steps plays the figure's computed steps instead.
    const visual = q.visual && typeof q.visual === 'object' ? (q.visual as { steps?: unknown }) : null;
    const computed = visual && Array.isArray(visual.steps) ? visual.steps : [];
    for (let i = 0; i < computed.length; i++) {
      const c = computed[i] as { text?: unknown } | null;
      if (c && typeof c === 'object' && typeof c.text === 'string') lines.push(toSpeech(c.text));
    }
  }

  const out = addSpeechSigs({}, lines);
  return Object.keys(out).length > 0 ? out : undefined;
}
