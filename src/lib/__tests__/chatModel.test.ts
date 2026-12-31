import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAT_MODEL_IDS, DEFAULT_CHAT_MODEL, MODELS, chatModel } from '@/lib/llm/models';

const saved = process.env.AI_CHAT_MODEL;
afterEach(() => {
  if (saved === undefined) delete process.env.AI_CHAT_MODEL;
  else process.env.AI_CHAT_MODEL = saved;
  vi.restoreAllMocks();
});

describe('the Sparky chat model', () => {
  it('is Claude Sonnet 5.6 by default', () => {
    delete process.env.AI_CHAT_MODEL;
    expect(DEFAULT_CHAT_MODEL).toBe('claude-sonnet-5-6');
    expect(chatModel()).toBe('claude-sonnet-5-6');
    expect(MODELS.chat).toBe('claude-sonnet-5-6');
  });

  it('follows AI_CHAT_MODEL when it names an allowed model, read on each request', () => {
    process.env.AI_CHAT_MODEL = ' claude-opus-5-5 ';
    expect(MODELS.chat).toBe('claude-opus-5-5');
    process.env.AI_CHAT_MODEL = 'claude-haiku-5-5';
    expect(MODELS.chat).toBe('claude-haiku-5-5');
  });

  it('ignores a value outside the allow-list, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.AI_CHAT_MODEL = 'claude-sonnet-5.6';
    expect(chatModel()).toBe(DEFAULT_CHAT_MODEL);
    expect(warn).toHaveBeenCalledTimes(1);
    process.env.AI_CHAT_MODEL = '';
    expect(chatModel()).toBe(DEFAULT_CHAT_MODEL);
  });

  it('allows only a short list that includes the default and the previous model', () => {
    expect(CHAT_MODEL_IDS).toContain(DEFAULT_CHAT_MODEL);
    expect(CHAT_MODEL_IDS).toContain('claude-opus-5-5');
    expect(CHAT_MODEL_IDS.length).toBeLessThanOrEqual(6);
  });

  it('leaves the other features on their own models', () => {
    process.env.AI_CHAT_MODEL = 'claude-opus-5-5';
    expect(MODELS.sonnet).toBe('claude-sonnet-4-6');
    expect(MODELS.opus).toBe('claude-opus-4-6');
  });
});
