import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import { UsageTally, logLlmUsage, logMessageUsage } from '@/lib/llm/usageLog';

let info: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  info = vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => {
  info.mockRestore();
});

/** The one logged line, split into its tag and its JSON. */
function loggedLine(): { tag: string; data: Record<string, unknown> } {
  expect(info).toHaveBeenCalledTimes(1);
  const line = String(info.mock.calls[0][0]);
  const space = line.indexOf(' ');
  return { tag: line.slice(0, space), data: JSON.parse(line.slice(space + 1)) as Record<string, unknown> };
}

const EXPECTED_KEYS = ['cacheRead', 'cacheWrite', 'feature', 'input', 'model', 'ms', 'output'];

describe('logMessageUsage (a whole Message)', () => {
  it('logs one [llm/usage] line with exactly the usage fields', () => {
    const started = Date.now() - 1500;
    logMessageUsage('misconception', 'claude-sonnet-x', {
      input_tokens: 812,
      output_tokens: 96,
      cache_read_input_tokens: 4000,
      cache_creation_input_tokens: null,
    }, started);
    const { tag, data } = loggedLine();
    expect(tag).toBe('[llm/usage]');
    expect(Object.keys(data).sort()).toEqual(EXPECTED_KEYS);
    expect(data).toMatchObject({
      feature: 'misconception', model: 'claude-sonnet-x', input: 812, output: 96, cacheRead: 4000, cacheWrite: 0,
    });
    expect(data.ms).toBeGreaterThanOrEqual(1500);
  });

  it('logs nothing when the API sent no usage', () => {
    logMessageUsage('chat', 'm', undefined, Date.now());
    logMessageUsage('chat', 'm', null, Date.now());
    logMessageUsage('chat', 'm', {}, Date.now());
    expect(info).not.toHaveBeenCalled();
  });

  it('never throws, even if logging itself fails', () => {
    info.mockImplementation(() => { throw new Error('log sink down'); });
    expect(() => logMessageUsage('chat', 'm', { input_tokens: 1, output_tokens: 1 }, Date.now())).not.toThrow();
    expect(() => logLlmUsage('chat', 'm', { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 }, Date.now())).not.toThrow();
  });

  it('ignores odd values rather than logging them', () => {
    logMessageUsage('chat', 'm', { input_tokens: -3, output_tokens: Number.NaN }, Date.now());
    expect(info).not.toHaveBeenCalled();
  });
});

describe('UsageTally (a stream)', () => {
  it('takes input and cache counts from message_start and the final output from the last message_delta', () => {
    const tally = new UsageTally();
    const events = [
      {
        type: 'message_start',
        message: {
          id: 'msg_1', type: 'message', role: 'assistant', model: 'm', content: [],
          stop_reason: null, stop_sequence: null,
          usage: { input_tokens: 2100, output_tokens: 1, cache_read_input_tokens: 9000, cache_creation_input_tokens: 300 },
        },
      },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Secret words a child typed' } },
      { type: 'message_delta', delta: { stop_reason: null, stop_sequence: null }, usage: { output_tokens: 200 } },
      { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 640 } },
      { type: 'message_stop' },
    ] as unknown as Anthropic.MessageStreamEvent[];
    events.forEach((e) => tally.addEvent(e));
    expect(tally.result()).toEqual({ input: 2100, output: 640, cacheRead: 9000, cacheWrite: 300 });

    logLlmUsage('chat', 'claude-opus-x', tally.result(), Date.now());
    const { data } = loggedLine();
    expect(Object.keys(data).sort()).toEqual(EXPECTED_KEYS);
    // Usage only: nothing a child wrote or saw, no name, no id.
    const line = String(info.mock.calls[0][0]);
    expect(line).not.toContain('Secret');
    expect(line).not.toMatch(/student|name|text|content|message/i);
  });

  it('lets a newer API send input counts on message_delta too', () => {
    const tally = new UsageTally();
    tally.addEvent({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5, input_tokens: 70 } } as unknown as Anthropic.MessageStreamEvent);
    expect(tally.result()).toEqual({ input: 70, output: 5, cacheRead: 0, cacheWrite: 0 });
  });

  it('gives null (so nothing is logged) when no event carried usage, and survives odd events', () => {
    const tally = new UsageTally();
    tally.addEvent({ type: 'message_start', message: null } as unknown as Anthropic.MessageStreamEvent);
    tally.addEvent({ type: 'message_delta' } as unknown as Anthropic.MessageStreamEvent);
    tally.addEvent({ type: 'ping' } as unknown as Anthropic.MessageStreamEvent);
    expect(tally.result()).toBeNull();
    logLlmUsage('chat', 'm', tally.result(), Date.now());
    expect(info).not.toHaveBeenCalled();
  });
});
