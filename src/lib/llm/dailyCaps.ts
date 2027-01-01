/**
 * Daily caps on the two expensive AI features, per child, per India-time day.
 * The counters read them through the child's entitlements
 * (src/lib/billing/entitlements.ts): while payments are off (the default)
 * every child gets exactly these values; with a plan they are the ceiling a
 * plan's own caps stay under. The voice caps work the same way
 * (src/lib/speech/voiceBudget.ts).
 *
 *   AI_CHAT_DAILY_CAP          Sparky chat messages a day   (default 30)
 *   AI_BOARD_COACH_DAILY_CAP   board-coach looks a day      (default 20)
 *
 * Set either to a whole number from 0 (none today) upwards in the Vercel
 * environment; anything else (unset, empty, not a number, negative) means the
 * default. Pure functions only: the counting lives in `usage.ts` (chat) and in
 * the board-coach route.
 */

export const DEFAULT_AI_CHAT_DAILY_CAP = 30;
export const DEFAULT_AI_BOARD_COACH_DAILY_CAP = 20;

/** A cap can be raised by env, but never past this (a typing slip cannot uncap the feature). */
export const MAX_DAILY_CAP = 1000;

/**
 * What a child is told when a daily cap is reached. Kind, never a fault
 * message, and it points at what still works.
 */
export const AI_REST_MESSAGE =
  'Sparky needs a rest for today \u2014 let\u2019s carry on tomorrow! You can still use hints and lessons.';

/**
 * What a child is told when a monthly allowance of a plan is used up (only
 * with payments on). Kind, no money words, and it points at what still works
 * (design/SUBSCRIPTION-PLAN.md, section 3.5).
 */
export const AI_MONTH_REST_CHAT_MESSAGE =
  'Sparky has done lots of chatting this month. Hints and lessons are still here!';
export const AI_MONTH_REST_MESSAGE =
  'Sparky has done lots of helping this month. Hints and lessons are still here!';

/** Read a cap from its env value; `fallback` when it is not a whole number of 0 or more. */
export function readDailyCap(envValue: string | undefined, fallback: number): number {
  if (envValue === undefined) return fallback;
  const text = envValue.trim();
  if (!/^\d{1,9}$/.test(text)) return fallback;
  return Math.min(MAX_DAILY_CAP, parseInt(text, 10));
}

/** Sparky chat messages a child may send in one India-time day. */
export function aiChatDailyCap(): number {
  return readDailyCap(process.env.AI_CHAT_DAILY_CAP, DEFAULT_AI_CHAT_DAILY_CAP);
}

/** Board-coach looks a child may have in one India-time day. */
export function aiBoardCoachDailyCap(): number {
  return readDailyCap(process.env.AI_BOARD_COACH_DAILY_CAP, DEFAULT_AI_BOARD_COACH_DAILY_CAP);
}

/**
 * The smaller AI helpers, each with its own daily cap (default 40), counted in
 * server memory per child (src/lib/llm/aiHelpCap.ts). At the cap the route
 * gives its usual static line, never an error.
 *
 *   AI_STUCK_COACH_DAILY_CAP        "Feeling stuck? Let Sparky help"
 *   AI_LESSON_REEXPLAIN_DAILY_CAP   "explain it differently" on a lesson
 *   AI_SESSION_NARRATIVE_DAILY_CAP  the end-of-session wrap-up line
 *   AI_MISCONCEPTION_DAILY_CAP      the common-mistake nudge after a miss (only
 *                                   a nudge not already cached is counted)
 *   AI_HOME_NARRATION_DAILY_CAP     Home's narration (5c, only when
 *                                   AI_SURFACE_ENABLED is on)
 */
export const DEFAULT_AI_HELP_DAILY_CAP = 40;

export type AiHelpKind =
  | 'stuck-coach'
  | 'lesson-reexplain'
  | 'session-narrative'
  | 'misconception'
  | 'home-narration';

const AI_HELP_CAP_ENV: Record<AiHelpKind, string> = {
  'stuck-coach': 'AI_STUCK_COACH_DAILY_CAP',
  'lesson-reexplain': 'AI_LESSON_REEXPLAIN_DAILY_CAP',
  'session-narrative': 'AI_SESSION_NARRATIVE_DAILY_CAP',
  misconception: 'AI_MISCONCEPTION_DAILY_CAP',
  'home-narration': 'AI_HOME_NARRATION_DAILY_CAP',
};

/** Uses of one AI helper a child may have in one India-time day. */
export function aiHelpDailyCap(kind: AiHelpKind): number {
  return readDailyCap(process.env[AI_HELP_CAP_ENV[kind]], DEFAULT_AI_HELP_DAILY_CAP);
}

/**
 * The chat limit that applies to a child: the plan's own limit (or the limit
 * used when monetisation is off) or the daily cap, whichever is lower.
 */
export function effectiveChatLimit(planLimit: number, cap: number): number {
  const plan = Number.isFinite(planLimit) ? Math.max(0, Math.floor(planLimit)) : 0;
  const top = Number.isFinite(cap) ? Math.max(0, Math.floor(cap)) : 0;
  return Math.min(plan, top);
}

export interface DailyCapDecision {
  /** May this use go ahead? */
  allowed: boolean;
  /** Uses left today AFTER this one (0 when it is not allowed). */
  remaining: number;
}

/**
 * The cap decision: `usedToday` uses have already been counted today; may one
 * more go ahead under `cap`?
 */
export function decideDailyCap(usedToday: number, cap: number): DailyCapDecision {
  const used = Number.isFinite(usedToday) ? Math.max(0, Math.floor(usedToday)) : 0;
  const top = Number.isFinite(cap) ? Math.max(0, Math.floor(cap)) : 0;
  if (used >= top) return { allowed: false, remaining: 0 };
  return { allowed: true, remaining: top - used - 1 };
}
