/**
 * A family's plan, read from the database (server only). Used only when
 * payments are on (`paymentsMode.ts`); with payments off nothing here runs and
 * no query is made.
 *
 * What it does, in order (design/SUBSCRIPTION-PLAN.md, sections 2.5, 3.3, 3.4, 4.1):
 *
 *   1. The parent's FamilySubscription. None yet: the 7-day trial starts, once
 *      per parent email (a SHA-256 of the address in TrialGrant; a child who
 *      signed up alone may already have started it). When the email has had
 *      its trial, a Free row is kept so the check is not repeated.
 *   2. The state that holds today (`effectiveStatus`): a trial, grace period or
 *      cancelled plan whose date has passed is written as `lapsed` (lazily, so
 *      no cron job is needed).
 *   3. Who is active: when the family has more children than its plan holds,
 *      the most recently active stay and the rest are paused
 *      (Student.planPausedAt); when places open, paused children come back.
 *      Nothing is ever deleted.
 *
 * Every write carries its own condition (unique keys, `where status = old`),
 * so two requests at once cannot do a step twice.
 */

import { createHash } from 'crypto';
import { prisma } from '@/lib/db';
import { familyChildLimit, type AllowancePeriod, type SubscriptionStatus } from './entitlements';
import { needsPauseCheck, planPauses, type PauseChild } from './pausing';
import { TRIAL, isBillingPeriod, isPlanKey, type PlanKey } from './plans';
import type { FamilyState } from './offers';
import { addDays, allowancePeriod, effectiveStatus, lazyStatusWrite, type FamilySub } from './state';

/** A SHA-256 of the normalised address: the only form in which a trial's email is kept. */
export function trialEmailHash(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export const FAMILY_SUB_SELECT = {
  id: true,
  planKey: true,
  billingPeriod: true,
  extraChildren: true,
  status: true,
  trialEndsAt: true,
  currentPeriodStart: true,
  currentPeriodEnd: true,
  graceEndsAt: true,
  cancelAtPeriodEnd: true,
  pendingPlanKey: true,
  provider: true,
} as const;

export type FamilySubRow = FamilySub & { id: string };

export interface FamilyChild {
  id: string;
  paused: boolean;
}

export interface Family {
  parentId: string;
  sub: FamilySubRow | null;
  /** The state that holds today. */
  status: SubscriptionStatus;
  /** The family's stored plan (null when there is none or it is not a known plan). */
  planKey: PlanKey | null;
  extraChildren: number;
  /** Where the monthly allowances are counted from, and when they refill. */
  period: AllowancePeriod;
  /** Children not removed, oldest first, with their place in the plan after step 3. */
  children: FamilyChild[];
  activeChildren: number;
  /** The most active children the family may have today. */
  childLimit: number;
}

function isUniqueClash(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: unknown }).code === 'P2002');
}

/**
 * The trial grant for `email`: made now (ending `endsAt`) when the address has
 * never had one. Returns the grant that holds, new or old.
 */
async function grantFor(email: string, endsAt: Date): Promise<{ endsAt: Date }> {
  const emailHash = trialEmailHash(email);
  const found = await prisma.trialGrant.findUnique({ where: { emailHash }, select: { endsAt: true } });
  if (found) return found;
  try {
    return await prisma.trialGrant.create({ data: { emailHash, endsAt }, select: { endsAt: true } });
  } catch (err) {
    if (!isUniqueClash(err)) throw err;
    const again = await prisma.trialGrant.findUnique({ where: { emailHash }, select: { endsAt: true } });
    if (!again) throw err;
    return again;
  }
}

/**
 * The first FamilySubscription of a parent: the trial when the email still has
 * one (new, or started by a child who signed up alone), else Free.
 */
async function firstSubscription(parentId: string, email: string, now: Date): Promise<FamilySubRow> {
  const grant = await grantFor(email, addDays(now, TRIAL.days));
  const trialing = grant.endsAt.getTime() > now.getTime();
  const data = trialing
    ? { parentId, planKey: TRIAL.plan, status: 'trialing', trialEndsAt: grant.endsAt }
    : { parentId, planKey: 'free', status: 'lapsed' };
  try {
    return await prisma.familySubscription.create({ data, select: FAMILY_SUB_SELECT });
  } catch (err) {
    if (!isUniqueClash(err)) throw err;
    const again = await prisma.familySubscription.findUnique({ where: { parentId }, select: FAMILY_SUB_SELECT });
    if (!again) throw err;
    return again;
  }
}

/** The latest answer of each child, for "most recently active". */
async function lastActive(ids: string[]): Promise<Map<string, Date>> {
  const out = new Map<string, Date>();
  if (ids.length === 0) return out;
  const rows = await prisma.attempt.groupBy({
    by: ['studentId'],
    where: { studentId: { in: ids } },
    _max: { createdAt: true },
  });
  for (const r of rows) {
    const at = r._max?.createdAt;
    if (at) out.set(r.studentId, at);
  }
  return out;
}

/**
 * The family of `parentId`, with the trial started, lapses written and pauses
 * settled. Null when there is no such parent (or it was removed).
 */
export async function loadFamily(parentId: string, now: Date = new Date()): Promise<Family | null> {
  const parent = await prisma.parent.findUnique({
    where: { id: parentId },
    select: {
      email: true,
      deletedAt: true,
      familySubscription: { select: FAMILY_SUB_SELECT },
      children: {
        where: { deletedAt: null },
        select: { id: true, planPausedAt: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
  if (!parent || parent.deletedAt) return null;

  let sub: FamilySubRow = parent.familySubscription ?? (await firstSubscription(parentId, parent.email, now));

  // Step 2: the dates. Written only when they change the state.
  const write = lazyStatusWrite(sub, now);
  if (write) {
    await prisma.familySubscription.updateMany({
      where: { id: sub.id, status: sub.status },
      data: write,
    });
    sub = { ...sub, ...write };
  }
  const status = effectiveStatus(sub, now);
  const planKey = isPlanKey(sub.planKey) ? sub.planKey : null;
  const childLimit = familyChildLimit(planKey, status, sub.extraChildren);

  // Step 3: who is active.
  let children = parent.children;
  if (needsPauseCheck(children, childLimit)) {
    const active = await lastActive(children.map((c) => c.id));
    const pauseInput: PauseChild[] = children.map((c) => ({ ...c, lastActiveAt: active.get(c.id) ?? null }));
    const plan = planPauses(pauseInput, childLimit);
    if (plan.pause.length > 0) {
      await prisma.student.updateMany({
        where: { id: { in: plan.pause }, parentId, planPausedAt: null },
        data: { planPausedAt: now },
      });
    }
    if (plan.unpause.length > 0) {
      await prisma.student.updateMany({
        where: { id: { in: plan.unpause }, parentId },
        data: { planPausedAt: null },
      });
    }
    const paused = new Set(plan.pause);
    const back = new Set(plan.unpause);
    children = children.map((c) => ({
      ...c,
      planPausedAt: paused.has(c.id) ? now : back.has(c.id) ? null : c.planPausedAt,
    }));
  }

  const list = children.map((c) => ({ id: c.id, paused: Boolean(c.planPausedAt) }));
  return {
    parentId,
    sub,
    status,
    planKey,
    extraChildren: sub.extraChildren,
    period: allowancePeriod(sub, status, now, TRIAL.days),
    children: list,
    activeChildren: list.filter((c) => !c.paused).length,
    childLimit,
  };
}

/**
 * A child who signed up alone and has no parent account yet: a family of one,
 * keyed by the parent email given at sign-up (section 3.3). On the trial while
 * the 7 days set at sign-up (`trialExpiresAt`) run, once per email; Free after.
 */
export async function unlinkedChildStatus(
  parentEmail: string | null,
  trialExpiresAt: Date | null,
  now: Date = new Date(),
): Promise<{ status: SubscriptionStatus; period: AllowancePeriod }> {
  const free = { status: 'none' as SubscriptionStatus, period: allowancePeriod(null, 'none', now, TRIAL.days) };
  if (!parentEmail || !parentEmail.trim() || !trialExpiresAt || trialExpiresAt.getTime() <= now.getTime()) return free;
  const grant = await grantFor(parentEmail, trialExpiresAt);
  const ends = Math.min(grant.endsAt.getTime(), trialExpiresAt.getTime());
  if (ends <= now.getTime()) return free;
  const trialEndsAt = new Date(ends);
  return {
    status: 'trialing',
    period: { start: addDays(trialEndsAt, -TRIAL.days), end: trialEndsAt },
  };
}

/** The family as the offers and the "Your plan" screen read it. */
export function familyState(family: Family): FamilyState {
  const sub = family.sub;
  return {
    planKey: family.planKey,
    status: family.status,
    billingPeriod: sub && isBillingPeriod(sub.billingPeriod) ? sub.billingPeriod : 'monthly',
    extraChildren: family.extraChildren,
    trialEndsAt: sub?.trialEndsAt ?? null,
    currentPeriodStart: sub?.currentPeriodStart ?? null,
    currentPeriodEnd: sub?.currentPeriodEnd ?? null,
    graceEndsAt: sub?.graceEndsAt ?? null,
    pendingPlanKey: sub?.pendingPlanKey && isPlanKey(sub.pendingPlanKey) ? sub.pendingPlanKey : null,
    activeChildren: family.activeChildren,
    pausedChildren: family.children.length - family.activeChildren,
  };
}
