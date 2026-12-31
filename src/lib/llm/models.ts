/**
 * The models Sparky chat may run on: the `AI_CHAT_MODEL` environment variable
 * must name one of these, so a typing slip cannot send chat to a model the
 * chat request was never checked against. Every id here accepts the chat
 * request as `streamChat` sends it: no `temperature`, no `thinking` setting
 * (each thinks adaptively by default), text and image input, prompt caching.
 *
 * - `claude-sonnet-5-6`  the default (owner decision, 31 Dec 2026: chat on Opus
 *                        cost too much). Half Opus 5.5's price per token.
 * - `claude-opus-5-5`    what chat ran on before; set it to switch back.
 * - `claude-opus-5-6`    needs 30-day data retention on the Anthropic account.
 * - `claude-sonnet-5-5`, `claude-haiku-5-5`  for side-by-side trials.
 */
export const CHAT_MODEL_IDS = [
  'claude-sonnet-5-6',
  'claude-opus-5-5',
  'claude-opus-5-6',
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
] as const;

export type ChatModelId = (typeof CHAT_MODEL_IDS)[number];

export const DEFAULT_CHAT_MODEL: ChatModelId = 'claude-sonnet-5-6';

let warnedAboutChatModel = '';

/**
 * Sparky chat's model: `AI_CHAT_MODEL` when it names an id in
 * `CHAT_MODEL_IDS`, otherwise `DEFAULT_CHAT_MODEL`. Changing the env value in
 * Vercel (and redeploying) switches the model with no code change.
 */
export function chatModel(): ChatModelId {
  const raw = (process.env.AI_CHAT_MODEL ?? '').trim();
  if (!raw) return DEFAULT_CHAT_MODEL;
  const found = CHAT_MODEL_IDS.find((id) => id === raw);
  if (found) return found;
  if (warnedAboutChatModel !== raw) {
    warnedAboutChatModel = raw;
    console.warn(`[llm/models] AI_CHAT_MODEL="${raw}" is not an allowed chat model; using ${DEFAULT_CHAT_MODEL}.`);
  }
  return DEFAULT_CHAT_MODEL;
}

/**
 * Single source of truth for Anthropic model IDs used across the app.
 *
 * - `haiku`  — cheap/fast; available but not currently wired to any feature.
 * - `sonnet` — stronger reasoning; used for grounded re-expression,
 *              narration, surfacing, stuck-step coaching, and grounded solve.
 * - `opus`   — strongest reasoning; reserved for the highest-stakes UNVERIFIED
 *              math generation (homework fresh-solve + AI question authoring),
 *              where correctness matters most and there is no verified fallback.
 * - `chat`   — Sparky, the conversational tutor: `chatModel()` above, read
 *              when each request is made (default Claude Sonnet 5.6). Every
 *              allowed chat model reasons before it answers (adaptive
 *              thinking, on by default), which is what makes its checking
 *              of a child's answer reliable. Chat only: the other features send a
 *              `temperature`, which these models do not accept.
 */
export const MODELS = {
  haiku: 'claude-haiku-4-5-20251001',
  sonnet: 'claude-sonnet-4-6',
  opus: 'claude-opus-4-6',
  get chat(): ChatModelId {
    return chatModel();
  },
} as const;

export type ModelKey = keyof typeof MODELS;
export type ModelId = (typeof MODELS)[ModelKey];

/**
 * The model that looks at the pencil pad for the live board coach
 * (`/api/coach/board`).
 *
 * Default: `sonnet` (Claude Sonnet 4.6). The reasons, in order:
 * - A child is waiting, so the reply must come back in a couple of seconds.
 *   The chat models always think before they answer and that cannot be
 *   turned off, so they are too slow here, and a small `max_tokens`
 *   could be used up by the thinking before any reply is written. Sonnet 4.6
 *   does not think unless asked to, and the coach does not ask.
 * - It has to read a child's handwriting and find the line where the working
 *   went astray. `haiku` would be quicker still, but it is the weakest reader
 *   of messy handwriting, and a coach that misreads a 7 as a 1 and "corrects"
 *   a line that was fine does more harm than one that takes a second longer.
 * - The coach sends no `temperature` and no `thinking` setting, so the request
 *   is one every model in `MODELS` accepts.
 *
 * Override with the `AI_BOARD_COACH_MODEL` environment variable (a full model
 * id, for example the `haiku` id above for more speed). If the override is a
 * model that always thinks, the coach's small `max_tokens` will need raising
 * in `boardCoach.ts` as well.
 */
export function boardCoachModel(): string {
  const override = process.env.AI_BOARD_COACH_MODEL;
  return override && override.trim() ? override.trim() : MODELS.sonnet;
}
