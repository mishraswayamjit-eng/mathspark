import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { signSpeech, verifySpeechSig, addSpeechSigs, questionVoiceSigs } from '../speech/voiceSign';
import { speechKey, sayUrl, VOICE_CACHE_VERSION } from '../speech/voices';
import { questionToSpeech, hintsToSpeech } from '../speech/mathToSpeech';

const saved = process.env.NEXTAUTH_SECRET;

beforeEach(() => {
  process.env.NEXTAUTH_SECRET = 'test-secret-not-real';
});
afterEach(() => {
  if (saved === undefined) delete process.env.NEXTAUTH_SECRET;
  else process.env.NEXTAUTH_SECRET = saved;
});

describe('voice line signatures', () => {
  it('verifies its own signature, whatever the spacing, and nothing else', () => {
    const sig = signSpeech('What is 3 plus 4?');
    expect(sig).toHaveLength(22);
    expect(verifySpeechSig('  What is 3\nplus 4? ', sig)).toBe(true);
    expect(verifySpeechSig('What is 3 plus 5?', sig)).toBe(false);
    expect(verifySpeechSig('What is 3 plus 4?', '')).toBe(false);
    expect(verifySpeechSig('What is 3 plus 4?', null)).toBe(false);
    expect(verifySpeechSig('What is 3 plus 4?', 'x'.repeat(22))).toBe(false);
  });

  it('signs nothing without a server secret', () => {
    delete process.env.NEXTAUTH_SECRET;
    expect(signSpeech('Hello')).toBe('');
    expect(verifySpeechSig('Hello', 'anything')).toBe(false);
  });

  it('keys signatures by speechKey', () => {
    const out = addSpeechSigs({}, ['One line.', '', null, 'Another line.']);
    expect(Object.keys(out).sort()).toEqual([speechKey('One line.'), speechKey('Another line.')].sort());
    expect(out[speechKey('One line.')]).toBe(signSpeech('One line.'));
  });

  it('signs the question line and the revealed hints exactly as the browser composes them', () => {
    const q = {
      questionText: 'What is 2 + 2?', questionLatex: '', option1: '3', option2: '4', option3: '5', option4: '6',
      correctAnswer: 'B', hint1: 'Count on.', hint2: 'Start at 2.', hint3: '',
      stepByStep: [{ step: 1, text: '2 + 2 = 4' }],
    };
    const sigs = questionVoiceSigs(q, { withSolution: true }) || {};
    const line = questionToSpeech({ ...q, interactionType: null, speech: null });
    expect(sigs[speechKey(line)]).toBe(signSpeech(line));
    expect(sigs[speechKey(hintsToSpeech(['Count on.'], ['']))]).toBeTruthy();
    expect(sigs[speechKey(hintsToSpeech(['Count on.', 'Start at 2.'], ['', '']))]).toBeTruthy();

    const hidden = questionVoiceSigs(q, { withSolution: false }) || {};
    expect(Object.keys(hidden)).toEqual([speechKey(line)]);
  });

  it('puts the signature last on the address', () => {
    expect(sayUrl('Half of 10 is 5.', 'warm', 'calm', 'abc')).toBe(
      `/api/voice/say?k=${VOICE_CACHE_VERSION}&v=warm&s=calm&t=Half%20of%2010%20is%205.&g=abc`,
    );
  });

  it('speechKey is 8 hex digits and ignores spacing', () => {
    expect(speechKey('a  b')).toMatch(/^[0-9a-f]{8}$/);
    expect(speechKey('a  b')).toBe(speechKey(' a b '));
    expect(speechKey('a b')).not.toBe(speechKey('a c'));
  });
});
