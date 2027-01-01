/**
 * The add-a-child gate (design/SUBSCRIPTION-PLAN.md, section 3.1). Pure and
 * client safe. Grown-up wording only: a child never sees this.
 *
 * A free place: add the child as today. No free place: a short, kind note that
 * says what would make room (a bigger plan, or an extra place on Family Plus),
 * never a fault message. The account limit of ACCOUNT_CHILD_LIMIT children
 * holds on every plan.
 *
 * Used by POST /api/parent/children and the Add a child page only when
 * payments are on; with payments off adding a child works exactly as before.
 */

import type { Entitlements } from './entitlements';
import {
  ACCOUNT_CHILD_LIMIT,
  PLANS,
  PLAN_ORDER,
  formatRupees,
  type PlanKey,
} from './plans';

export type AddChildBlockReason = 'account_full' | 'plan_full' | 'trial_full' | 'extra_place';

export interface AddChildBlock {
  reason: AddChildBlockReason;
  /** One short line for the heading. */
  title: string;
  /** What would make room. */
  line: string;
  /** Plans with room for one more child, cheapest first. */
  upgradeTo: PlanKey[];
  /** On Family Plus with a place still to buy: its monthly price (provisional). */
  extraPlacePaise: number | null;
}

export type AddChildDecision = { allowed: true } | { allowed: false; block: AddChildBlock };

/** Why no free place: the code the API sends with a refused add. */
export const ADD_CHILD_BLOCKED_CODE = 'add_child_needs_room';

function childrenWord(n: number): string {
  return n === 1 ? '1 child' : `${n} children`;
}

function names(keys: PlanKey[]): string {
  const list = keys.map((k) => PLANS[k].name);
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}`;
}

const STAYS = 'Everything your children have done stays just as it is.';

/** Paid plans above `from` that include room for `children + 1` children. */
function plansWithRoom(from: PlanKey | null, children: number): PlanKey[] {
  const start = from ? PLAN_ORDER.indexOf(from) + 1 : 0;
  return PLAN_ORDER.slice(start).filter((k) => PLANS[k].priceMonthlyPaise > 0 && PLANS[k].childCap > children);
}

/**
 * May a family with `currentChildren` active children add one more? Removed
 * children never count; paused children are left out by the caller.
 */
export function canAddChild(ent: Entitlements, currentChildren: number): AddChildDecision {
  const n = Number.isFinite(currentChildren) ? Math.max(0, Math.floor(currentChildren)) : 0;

  if (n >= ACCOUNT_CHILD_LIMIT) {
    return {
      allowed: false,
      block: {
        reason: 'account_full',
        title: `Your account has room for ${childrenWord(ACCOUNT_CHILD_LIMIT)}`,
        line: 'That is the most one parent account can have.',
        upgradeTo: [],
        extraPlacePaise: null,
      },
    };
  }
  const limit = ent.children.limit;
  if (n < limit || ent.source === 'payments_off' || !ent.planKey) return { allowed: true };

  const plan = PLANS[ent.planKey];

  if (ent.status === 'trialing') {
    const upgradeTo = plansWithRoom(null, n);
    return {
      allowed: false,
      block: {
        reason: 'trial_full',
        title: `The free trial has room for ${childrenWord(limit)}`,
        line: upgradeTo.length > 0
          ? `To add another child now, choose ${names(upgradeTo)}. ${STAYS}`
          : `To add another child now, choose a plan. ${STAYS}`,
        upgradeTo,
        extraPlacePaise: null,
      },
    };
  }

  if (plan.extraChild && ent.children.extra < ent.children.extraMax) {
    return {
      allowed: false,
      block: {
        reason: 'extra_place',
        title: `Your ${plan.name} plan has room for ${childrenWord(limit)}`,
        line: `You can add a place for another child for ${formatRupees(plan.extraChild.priceMonthlyPaise)} a month. ${STAYS}`,
        upgradeTo: [],
        extraPlacePaise: plan.extraChild.priceMonthlyPaise,
      },
    };
  }

  const upgradeTo = plansWithRoom(ent.planKey, n);
  return {
    allowed: false,
    block: {
      reason: 'plan_full',
      title: `Your ${plan.name} plan has room for ${childrenWord(limit)}`,
      line: upgradeTo.length > 0
        ? `To add another child, move to ${names(upgradeTo)}. ${STAYS}`
        : `That is the most this plan can hold. ${STAYS}`,
      upgradeTo,
      extraPlacePaise: null,
    },
  };
}
