/**
 * Entitlements: every limit that applies to one child, worked out from the
 * family's plan (design/SUBSCRIPTION-PLAN.md, section 4.1). Pure and client
 * safe; the server loader is `loadEntitlements.ts`.
 *
 * Two modes:
 *
 * - Payments off (the default, `PAYMENTS_PROVIDER` unset or `none`): exactly
 *   today's limits. Each cap is the env value it has always been
 *   (`AI_CHAT_DAILY_CAP`, `AI_BOARD_COACH_DAILY_CAP`, `AI_VOICE_*`, the
 *   `AI_*_DAILY_CAP` helper caps) and a family may have up to
 *   `ACCOUNT_CHILD_LIMIT` children. No monthly allowances.
 * - A plan: the plan's level from `plans.ts`, with each daily cap held under
 *   the same env value, which becomes a global ceiling (`0` still turns a
 *   feature off for everyone).
 *
 * Monthly allowances apply over `period` (the family's plan period, the trial,
 * or the India-time calendar month on Free) and are counted on the `UsageLog`
 * columns by `meters.ts` (board coach, voice, listening, helpers) and
 * `src/lib/llm/usage.ts` (chat).
 */

import type { AiHelpKind } from '@/lib/llm/dailyCaps';
import {
  ACCOUNT_CHILD_LIMIT,
  LEVELS,
  PLANS,
  TRIAL,
  type Level,
  type Meter,
  type PlanKey,
} from './plans';

/** The family's subscription state (design section 5.2), plus `none` for no subscription at all. */
export type SubscriptionStatus =
  | 'none'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'grace'
  | 'cancelled'
  | 'lapsed';

export const AI_HELP_KINDS: readonly AiHelpKind[] = [
  'stuck-coach',
  'lesson-reexplain',
  'session-narrative',
  'misconception',
  'home-narration',
];

/** Today's env caps, read on the server (`readCapCeilings` in `loadEntitlements.ts`). */
export interface CapCeilings {
  chatDaily: number;
  coachDaily: number;
  voiceCharsDaily: number;
  voiceCallsDaily: number;
  listenTurnsDaily: number;
  helpDaily: Record<AiHelpKind, number>;
}

export type EntitlementInput =
  | { payments: 'off'; activeChildren?: number }
  | {
      payments: 'on';
      /** The family's plan; `null` when it has none (then Free, or the trial). */
      planKey: PlanKey | null;
      /**
       * Already resolved for today: a grace or cancelled plan whose date has
       * passed must arrive here as `lapsed` (that check belongs to the loader).
       */
      status: SubscriptionStatus;
      /** Extra child places bought on top of the plan (Family Plus only). */
      extraChildren?: number;
      /** The family's active (not paused, not removed) children. */
      activeChildren: number;
      /** This child is outside the family's cap: the "resting" entitlements. */
      childPaused?: boolean;
      /** Where the monthly allowances are counted from (and to). */
      period?: AllowancePeriod | null;
    };

/** The stretch of time the monthly allowances cover. */
export interface AllowancePeriod {
  start: Date;
  /** When the allowances refill; null when not known. */
  end: Date | null;
}

export interface Entitlements {
  /** `payments_off`: today's limits. `plan`: worked out from a plan. */
  source: 'payments_off' | 'plan';
  /** The plan whose allowances apply (the trial's plan while trialing); `null` with payments off. */
  planKey: PlanKey | null;
  status: SubscriptionStatus | null;
  /** May this child use practice, lessons, tests and Sparky? */
  childActive: boolean;
  /** Where the monthly allowances are counted from; null with payments off (no monthly allowances). */
  period: AllowancePeriod | null;
  children: {
    /** Active children the family may have. */
    limit: number;
    active: number;
    /** Free places left (0 when full or over). */
    slotsLeft: number;
    /** Extra places already bought, and the most the plan allows. */
    extra: number;
    extraMax: number;
  };
  chat: Meter;
  coach: Meter;
  voiceChars: Meter;
  /** Speaking requests a day: a guard against endless tiny requests, the same on every plan. */
  voiceCalls: { daily: number };
  listenTurns: Meter;
  help: { daily: Record<AiHelpKind, number>; monthly: number | null };
  practiceDailyQuestions: number | null;
  mockTestsPerMonth: number | null;
  allGrades: boolean;
}

function whole(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

function helpMap(f: (kind: AiHelpKind) => number): Record<AiHelpKind, number> {
  const out = {} as Record<AiHelpKind, number>;
  for (const kind of AI_HELP_KINDS) out[kind] = whole(f(kind));
  return out;
}

function childCounts(limit: number, active: number, extra: number, extraMax: number): Entitlements['children'] {
  const a = whole(active);
  return { limit, active: a, slotsLeft: Math.max(0, limit - a), extra, extraMax };
}

/** Today's limits, unchanged: what every child gets while payments are off. */
function paymentsOff(c: CapCeilings, activeChildren = 0): Entitlements {
  return {
    source: 'payments_off',
    planKey: null,
    status: null,
    childActive: true,
    period: null,
    children: childCounts(ACCOUNT_CHILD_LIMIT, activeChildren, 0, 0),
    chat: { daily: whole(c.chatDaily), monthly: null },
    coach: { daily: whole(c.coachDaily), monthly: null },
    voiceChars: { daily: whole(c.voiceCharsDaily), monthly: null },
    voiceCalls: { daily: whole(c.voiceCallsDaily) },
    listenTurns: { daily: whole(c.listenTurnsDaily), monthly: null },
    help: { daily: helpMap((k) => c.helpDaily[k]), monthly: null },
    practiceDailyQuestions: null,
    mockTestsPerMonth: null,
    allGrades: true,
  };
}

/** A plan meter held under its env ceiling; the monthly allowance scaled by `share` (the trial). */
function capped(m: Meter, ceiling: number, share: number): Meter {
  return {
    daily: Math.min(whole(m.daily), whole(ceiling)),
    monthly: m.monthly === null ? null : Math.floor(whole(m.monthly) * share),
  };
}

const RESTING: Meter = { daily: 0, monthly: 0 };

const PAID_STATUSES: readonly SubscriptionStatus[] = ['active', 'past_due', 'grace', 'cancelled'];

/**
 * The plan whose allowances apply: the trial's plan while trialing, the
 * family's plan in a paid state, otherwise Free.
 */
export function planInForce(planKey: PlanKey | null, status: SubscriptionStatus): PlanKey {
  if (status === 'trialing') return TRIAL.plan;
  if (planKey && PAID_STATUSES.includes(status)) return planKey;
  return 'free';
}

/** Active children the family may have: the plan's cap plus extra places, never past the account limit. */
export function familyChildLimit(planKey: PlanKey | null, status: SubscriptionStatus, extraChildren: number): number {
  const plan = PLANS[planInForce(planKey, status)];
  const extra = Math.min(whole(extraChildren), plan.extraChild?.max ?? 0);
  return Math.min(ACCOUNT_CHILD_LIMIT, plan.childCap + extra);
}

/**
 * The limits for one child. Pure: the plan, the state, the family's number of
 * active children and today's env caps in; every limit out.
 */
export function entitlementsFor(input: EntitlementInput, ceilings: CapCeilings): Entitlements {
  if (input.payments === 'off') return paymentsOff(ceilings, input.activeChildren);

  // Which plan's allowances apply.
  const trialing = input.status === 'trialing';
  const planKey = planInForce(input.planKey, input.status);

  const plan = PLANS[planKey];
  const level: Level = LEVELS[plan.level];
  const share = trialing ? TRIAL.monthlyShare : 1;

  const extraMax = plan.extraChild?.max ?? 0;
  const extra = Math.min(whole(input.extraChildren ?? 0), extraMax);
  const limit = familyChildLimit(input.planKey, input.status, input.extraChildren ?? 0);
  const children = childCounts(limit, input.activeChildren, extra, extraMax);

  const base: Entitlements = {
    source: 'plan',
    planKey,
    status: input.status,
    childActive: true,
    period: input.period ?? null,
    children,
    chat: capped(level.chat, ceilings.chatDaily, share),
    coach: capped(level.coach, ceilings.coachDaily, share),
    voiceChars: capped(level.voiceChars, ceilings.voiceCharsDaily, share),
    voiceCalls: { daily: whole(ceilings.voiceCallsDaily) },
    listenTurns: capped(level.listenTurns, ceilings.listenTurnsDaily, share),
    help: {
      daily: helpMap((k) => Math.min(level.help.daily, ceilings.helpDaily[k])),
      monthly: level.help.monthly === null ? null : Math.floor(level.help.monthly * share),
    },
    practiceDailyQuestions: level.practiceDailyQuestions,
    mockTestsPerMonth: level.mockTestsPerMonth,
    allGrades: level.allGrades,
  };

  if (!input.childPaused) return base;

  // A paused child keeps everything they have done and can see it, but starts
  // nothing new until a place opens (design section 3.4).
  return {
    ...base,
    childActive: false,
    chat: RESTING,
    coach: RESTING,
    voiceChars: RESTING,
    listenTurns: RESTING,
    help: { daily: helpMap(() => 0), monthly: 0 },
    practiceDailyQuestions: 0,
    mockTestsPerMonth: 0,
  };
}
