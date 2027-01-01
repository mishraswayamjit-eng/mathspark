/**
 * The server loader for entitlements (server only).
 *
 * Today it can only answer "payments off": there is nowhere to keep a family's
 * plan yet (the `FamilySubscription` model of the design, section 6, is not
 * approved). So every child gets exactly today's limits, read from the same env
 * values as before, whatever `PAYMENTS_PROVIDER` says. Phase 2 of the design
 * reads the family's plan here when `paymentsOn()` is true; callers do not
 * change.
 *
 * Async on purpose: that later version queries the database.
 */

import {
  aiBoardCoachDailyCap,
  aiChatDailyCap,
  aiHelpDailyCap,
} from '@/lib/llm/dailyCaps';
import { voiceDailyCalls, voiceDailyChars, voiceSttDailyCap } from '@/lib/speech/voiceBudget';
import { AI_HELP_KINDS, entitlementsFor, type CapCeilings, type Entitlements } from './entitlements';
import type { AiHelpKind } from '@/lib/llm/dailyCaps';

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

/** The limits for one child. Today: payments off, today's caps. */
export async function entitlementsForStudent(studentId: string): Promise<Entitlements> {
  void studentId; // Phase 2: child → family → plan.
  return entitlementsFor({ payments: 'off' }, readCapCeilings());
}

/**
 * The limits for a family (the parent account) with `activeChildren` children,
 * for the add-a-child gate. Today: payments off, up to ACCOUNT_CHILD_LIMIT.
 */
export async function entitlementsForFamily(parentId: string, activeChildren: number): Promise<Entitlements> {
  void parentId; // Phase 2: parent → FamilySubscription.
  return entitlementsFor({ payments: 'off', activeChildren }, readCapCeilings());
}
