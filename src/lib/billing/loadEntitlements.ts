/**
 * The server loader for entitlements (server only).
 *
 * Payments off (the default, `PAYMENTS_PROVIDER` unset or `none`): exactly
 * today's limits, read from the same env values as before, and no database
 * query at all. Payments on: the family's plan and state from the database
 * (`family.ts`: trial, lapse, grace, pausing), under the same env values as
 * ceilings.
 *
 * If reading the family fails, the error is logged and the child gets today's
 * limits (the payments-off answer): never a fault on a child's screen, and the
 * cost stays within today's env caps.
 */

import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import {
  aiBoardCoachDailyCap,
  aiChatDailyCap,
  aiHelpDailyCap,
} from '@/lib/llm/dailyCaps';
import { voiceDailyCalls, voiceDailyChars, voiceSttDailyCap } from '@/lib/speech/voiceBudget';
import { AI_HELP_KINDS, entitlementsFor, type CapCeilings, type Entitlements } from './entitlements';
import type { AiHelpKind } from '@/lib/llm/dailyCaps';
import { paymentsOn } from './paymentsMode';
import { loadFamily, unlinkedChildStatus, type Family } from './family';

/** Today's caps from the env, through the readers that have always read them. */
export function readCapCeilings(): CapCeilings {
  const helpDaily = {} as Record<AiHelpKind, number>;
  for (const kind of AI_HELP_KINDS) helpDaily[kind] = aiHelpDailyCap(kind);
  return {
    chatDaily: aiChatDailyCap(),
    coachDaily: aiBoardCoachDailyCap(),
    voiceCharsDaily: voiceDailyChars(),
    voiceCallsDaily: voiceDailyCalls(),
    listenTurnsDaily: voiceSttDailyCap(),
    helpDaily,
  };
}

function paymentsOffFor(activeChildren?: number): Entitlements {
  return entitlementsFor({ payments: 'off', activeChildren }, readCapCeilings());
}

/** The entitlements of one child of `family`. */
export function entitlementsInFamily(family: Family, studentId: string | null): Entitlements {
  const child = studentId ? family.children.find((c) => c.id === studentId) : undefined;
  return entitlementsFor(
    {
      payments: 'on',
      planKey: family.planKey,
      status: family.status,
      extraChildren: family.extraChildren,
      activeChildren: family.activeChildren,
      childPaused: child ? child.paused : false,
      period: family.period,
    },
    readCapCeilings(),
  );
}

/** The limits for one child. */
export async function entitlementsForStudent(studentId: string): Promise<Entitlements> {
  if (!paymentsOn()) return paymentsOffFor();
  try {
    const now = new Date();
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { parentId: true, parentEmail: true, trialExpiresAt: true },
    });
    if (student?.parentId) {
      const family = await loadFamily(student.parentId, now);
      if (family) return entitlementsInFamily(family, studentId);
    }
    // No parent account yet (or none found): a family of one.
    const alone = await unlinkedChildStatus(student?.parentEmail ?? null, student?.trialExpiresAt ?? null, now);
    return entitlementsFor(
      { payments: 'on', planKey: null, status: alone.status, activeChildren: 1, period: alone.period },
      readCapCeilings(),
    );
  } catch (err) {
    logError('[billing] could not read the family plan; today\'s limits apply', err);
    return paymentsOffFor();
  }
}

/**
 * The limits for a family (the parent account), for the add-a-child gate and
 * the parent's plan screen. With payments off: up to ACCOUNT_CHILD_LIMIT, with
 * `activeChildren` as given. With payments on, the family's own count of active
 * (not paused) children is used.
 */
export async function entitlementsForFamily(parentId: string, activeChildren: number): Promise<Entitlements> {
  if (!paymentsOn()) return paymentsOffFor(activeChildren);
  try {
    const family = await loadFamily(parentId);
    if (family) return entitlementsInFamily(family, null);
    return entitlementsFor({ payments: 'on', planKey: null, status: 'none', activeChildren }, readCapCeilings());
  } catch (err) {
    logError('[billing] could not read the family plan; today\'s limits apply', err);
    return paymentsOffFor(activeChildren);
  }
}
