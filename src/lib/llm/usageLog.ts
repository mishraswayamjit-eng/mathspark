import type Anthropic from '@anthropic-ai/sdk';
import { logInfo } from '@/lib/logger';
import type { UsageFeature } from './types';

// What each model call costs, for measuring real cost after launch
// (design/COST-MODEL.md). After every call the seam logs ONE line:
//
//   [llm/usage] {"feature":"chat","model":"claude-opus-5-5","input":1234,"output":567,"cacheRead":9000,"cacheWrite":0,"ms":4210}
//
// Usage only: the feature, the model id, the token counts the API returned and
// how long the call took. Never the messages, a child's name or a student id.
// It never throws and never waits on anything: a call with no usage logs nothing.

/** The token counts of one call, as the API reports them. */
export interface TokenUsage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/**
 * The usage fields this module reads. `satisfies` makes `tsc` check each name
 * against the installed SDK's `Usage` type (the usage object on a Message).
 */
const USAGE_FIELDS = [
  'input_tokens',
  'output_tokens',
  'cache_read_input_tokens',
  'cache_creation_input_tokens',
] as const satisfies readonly (keyof Anthropic.Usage)[];

type UsageLike = Partial<Record<(typeof USAGE_FIELDS)[number], number | null>>;

function count(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
}

/**
 * Collects the usage of one call: from a whole Message (`res.usage`), or from a
 * stream, event by event. In a stream `message_start` carries the input and
 * cache counts, and each `message_delta` carries the output count so far (the
 * last one is the total; a newer API may send the input counts there too, and
 * those then win).
 */
export class UsageTally {
  private seen = false;
  private u: TokenUsage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

  /** Take what a usage object holds; fields it lacks keep their value. */
  add(usage: UsageLike | null | undefined): void {
    if (!usage || typeof usage !== 'object') return;
    const input = count(usage.input_tokens);
    const output = count(usage.output_tokens);
    const cacheRead = count(usage.cache_read_input_tokens);
    const cacheWrite = count(usage.cache_creation_input_tokens);
    if (input !== undefined) { this.u.input = input; this.seen = true; }
    if (output !== undefined) { this.u.output = output; this.seen = true; }
    if (cacheRead !== undefined) this.u.cacheRead = cacheRead;
    if (cacheWrite !== undefined) this.u.cacheWrite = cacheWrite;
  }

  /** Read the usage off one stream event (only `message_start` and `message_delta` carry it). */
  addEvent(event: Anthropic.MessageStreamEvent): void {
    try {
      if (event.type === 'message_start') this.add(event.message.usage);
      else if (event.type === 'message_delta') this.add(event.usage as UsageLike);
    } catch {
      // A shape this code does not know: no usage from this event.
    }
  }

  /** The counts, or null when the API sent no usage at all. */
  result(): TokenUsage | null {
    return this.seen ? { ...this.u } : null;
  }
}

/**
 * Log one call's usage. Never throws. Logs nothing when there is no usage.
 * `startedAt` is `Date.now()` taken just before the call.
 */
export function logLlmUsage(feature: UsageFeature, model: string, usage: TokenUsage | null, startedAt: number): void {
  try {
    if (!usage) return;
    logInfo('[llm/usage]', {
      feature: String(feature).slice(0, 40),
      model: String(model).slice(0, 80),
      input: usage.input,
      output: usage.output,
      cacheRead: usage.cacheRead,
      cacheWrite: usage.cacheWrite,
      ms: Math.max(0, Math.round(Date.now() - startedAt)),
    });
  } catch {
    // Logging must never break or slow a reply.
  }
}

/** Log a whole Message's usage (a non-streaming call). Never throws. */
export function logMessageUsage(feature: UsageFeature, model: string, usage: UsageLike | null | undefined, startedAt: number): void {
  try {
    const tally = new UsageTally();
    tally.add(usage);
    logLlmUsage(feature, model, tally.result(), startedAt);
  } catch {
    // Never let logging reach the caller.
  }
}
