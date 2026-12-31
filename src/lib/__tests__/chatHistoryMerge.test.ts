import { describe, expect, it } from 'vitest';
import { mergeHistory } from '@/lib/chatHistoryMerge';

interface Msg { id: string; role: 'user' | 'assistant'; content: string }

const opening: Msg = { id: 'opening', role: 'assistant', content: 'Hi! I am Sparky.' };
const sent: Msg = { id: 'user-1', role: 'user', content: 'What is 7 x 8?' };
const reply: Msg = { id: 'asst-2', role: 'assistant', content: 'It is 56!' };

describe('mergeHistory', () => {
  it('keeps a message sent before the history arrived, after the greeting', () => {
    expect(mergeHistory([opening], [sent])).toEqual([opening, sent]);
  });

  it('keeps a reply already received, in order after the child message', () => {
    expect(mergeHistory([opening], [sent, reply])).toEqual([opening, sent, reply]);
  });

  it('puts saved history first, then what is on screen', () => {
    const old1: Msg = { id: 'db-1', role: 'user', content: 'Hello' };
    const old2: Msg = { id: 'db-2', role: 'assistant', content: 'Hi there' };
    expect(mergeHistory([old1, old2], [sent, reply])).toEqual([old1, old2, sent, reply]);
  });

  it('does not show a message twice when it is already in the history', () => {
    const saved: Msg = { id: 'db-1', role: 'user', content: 'Hello' };
    expect(mergeHistory([saved], [saved, sent])).toEqual([saved, sent]);
  });

  it('with nothing on screen, is just the history', () => {
    expect(mergeHistory([opening], [])).toEqual([opening]);
  });

  it('with an empty history, keeps everything on screen', () => {
    expect(mergeHistory([], [sent, reply])).toEqual([sent, reply]);
  });
});
