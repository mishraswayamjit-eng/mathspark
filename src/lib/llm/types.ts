import type { ModelKey } from './models';

/** A single turn in a conversation sent to the model. */
export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Feature identifiers for per-feature usage accounting + caching. */
export type LlmFeature =
  | 'chat'
  | 'misconception'
  | 'session-narrative'
  | 'report-narrative'
  | 'lesson-reexplain'
  | 'stuck-coach'
  | 'surface'
  | 'author';

/**
 * The feature named on each `[llm/usage]` line (usageLog.ts): the features
 * above, plus calls that have no usage accounting of their own.
 */
export type UsageFeature =
  | LlmFeature
  | 'author-sanity'
  | 'enrich'
  | 'enrich-solve'
  | 'board-coach'
  | 'unknown';

/** Options shared by both streaming and non-streaming completions. */
export interface CompletionOptions {
  model: ModelKey;
  system: string;
  messages: LlmMessage[];
  maxTokens: number;
  temperature?: number;
  /** Named on the usage log line (`[llm/usage]`); 'unknown' when left out. */
  feature?: UsageFeature;
}

/** Result of a non-streaming completion. */
export interface CompletionResult {
  text: string;
  /** True when the model stopped for a reason other than `end_turn`. */
  truncated: boolean;
}
