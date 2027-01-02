import { describe, expect, it } from 'vitest';
import { chatReturnPath, fullChatHref } from '@/lib/chatReturn';

describe('chatReturnPath', () => {
  it('keeps an in-app path with its query', () => {
    expect(chatReturnPath('/practice/grade5?subTopic=fraction&level=hard')).toBe('/practice/grade5?subTopic=fraction&level=hard');
    expect(chatReturnPath('/learn/living/Q1')).toBe('/learn/living/Q1');
  });

  it('falls back to Home for nothing, other sites and the chat itself', () => {
    for (const bad of [null, undefined, '', '  ', 'practice', 'https://example.com/x', '//example.com', '/\\example.com', '/a\\b', '/chat', '/chat?from=/x', '/chat/1', `/${'a'.repeat(700)}`]) {
      expect(chatReturnPath(bad)).toBe('/home');
    }
  });
});

describe('fullChatHref', () => {
  it('carries the screen the chat was opened from', () => {
    expect(fullChatHref('/practice/grade5?subTopic=fraction')).toBe('/chat?from=%2Fpractice%2Fgrade5%3FsubTopic%3Dfraction');
  });

  it('is the plain chat link when there is nowhere to return to', () => {
    expect(fullChatHref('')).toBe('/chat');
    expect(fullChatHref('/home')).toBe('/chat');
    expect(fullChatHref('//example.com')).toBe('/chat');
  });

  it('round-trips through the link', () => {
    const here = '/practice/ch07-08?level=easy&chapter=gr5_fractions.basics';
    const from = new URL(fullChatHref(here), 'https://x.test').searchParams.get('from');
    expect(chatReturnPath(from)).toBe(here);
  });
});
