import type { ReactNode } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Panes from '@/components/ui/Panes';
import SectionTitle from '@/components/ui/SectionTitle';
import LoadingState from '@/components/ui/LoadingState';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import { PinField, FormMessage } from '../../auth/_parts/Field';
import { isUnlimitedPlan } from '@/lib/usageLimits';
import { displayName } from '@/lib/displayName';
import ParentFrame from '../_parts/ParentFrame';
import IconDisc from '../_parts/IconDisc';
import { PARENT_UNLOCK_MINUTES } from '@/lib/parent/grownUpLock';
import { CHATS_TITLE, chatsHref } from '@/lib/parent/childChats';
import { PLANS, PLAN_ORDER, formatRupees } from '@/lib/billing/plans';

// The parent dashboard's pieces (Notebook look, calm): one card per child, the
// side pane (add a child, plans, good to know) and the page layout, shared by
// page.tsx and its loading state so nothing jumps when the children arrive.
// Everything here is presentational: page.tsx keeps the data, the requests and
// the state, and passes them in. No hooks.
//
//   Phone     one column: the children, then the side cards
//   Tablet    two panes: the children | the side cards
//   Laptop    three areas: the children in two columns | the side cards

export interface Child {
  id:                      string;
  name:                    string;
  grade:                   number;
  /** Whether a login PIN has been set (the PIN itself never reaches the browser). */
  hasPin?:                 boolean;
  subscriptionId:          string | null;
  dailyUsageMinutes:       number;
  lastActiveDate:          string | null;
  aiChatMessagesUsedToday: number;
  subscription:            { name: string; tier: number; dailyLimitMinutes: number; aiChatDailyLimit: number } | null;
}

/** A quiet text button that is still a 48px touch target. */
const quietButtonClass =
  'inline-flex items-center justify-center min-h-[48px] px-2 text-label font-extrabold text-ink-muted underline underline-offset-4 hover:text-ink disabled:opacity-50';

// ─── Layout ──────────────────────────────────────────────────────────────────

/** The page's panes: the children's cards (main) and the side cards. */
export function DashboardLayout({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <Panes
      main={main}
      side={side}
      tab="minmax(0,1.55fr) minmax(0,1fr)"
      lap="minmax(0,1fr) 360px"
      className="lap:gap-10"
    />
  );
}

/** The children's cards: one column, two columns on a laptop. */
export function ChildGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 lap:grid-cols-2 lap:gap-5 items-start">{children}</div>;
}

/** The loading state: the real header, then blocks where the cards will be. */
export function DashboardSkeleton() {
  return (
    <ParentFrame header={{ title: 'Parent dashboard' }}>
      <DashboardLayout
        main={
          <div className="space-y-4">
            <div className="h-7 w-44 rounded-full bg-line motion-safe:animate-pulse" aria-hidden="true" />
            <ChildGrid>
              <LoadingState rows={1} shape="card" label="Getting your children's details" />
              <div className="hidden lap:block" aria-hidden="true">
                <LoadingState rows={1} shape="card" />
              </div>
            </ChildGrid>
          </div>
        }
        side={
          <div className="hidden tab:block" aria-hidden="true">
            <LoadingState rows={2} shape="card" />
          </div>
        }
      />
    </ParentFrame>
  );
}

// ─── One child's card ────────────────────────────────────────────────────────

export interface ChildCardProps {
  child: Child;
  /** The monetization switch (src/lib/monetization.ts), passed in so the dev story can show both. */
  monetized: boolean;
  /** A remove request is running for this child. */
  busy: boolean;
  /** "Remove <name>?" is showing. */
  confirming: boolean;
  removeError: string | null;
  /** The PIN form is open for this child. */
  pinEditing: boolean;
  pinValue: string;
  pinBusy: boolean;
  /** The last PIN result for this child. */
  pinMsg: { ok: boolean; text: string } | null;
  /** "Practise" could not start a session for this child. */
  loginFailed: boolean;
  onPractise: () => void;
  /** Opens "Edit" (first name and grade). */
  onEdit: () => void;
  onOpenPin: () => void;
  onPinChange: (pin: string) => void;
  onSavePin: () => void;
  onCancelPin: () => void;
  onAskRemove: () => void;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
}

export function ChildCard({
  child,
  monetized,
  busy,
  confirming,
  removeError,
  pinEditing,
  pinValue,
  pinBusy,
  pinMsg,
  loginFailed,
  onPractise,
  onEdit,
  onOpenPin,
  onPinChange,
  onSavePin,
  onCancelPin,
  onAskRemove,
  onConfirmRemove,
  onCancelRemove,
}: ChildCardProps) {
  const limit      = child.subscription?.dailyLimitMinutes ?? 60;
  const unlimited  = !monetized || isUnlimitedPlan(limit);
  const usedPct    = unlimited ? 100 : Math.min(100, Math.round((child.dailyUsageMinutes / limit) * 100));
  const lastActive = child.lastActiveDate
    ? new Date(child.lastActiveDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    : 'Never';
  const usageLabel = unlimited ? 'Unlimited' : `${child.dailyUsageMinutes} / ${limit} min`;
  const name       = displayName(child.name);

  return (
    <Card as="section" pad="none" aria-label={name}>
      {/* Who, and the two ways in */}
      <div className="p-4 tab:p-5">
        <div className="flex items-start gap-3">
          <IconDisc name="child" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
              <h3 className="font-display text-title text-ink [overflow-wrap:anywhere]">{name}</h3>
              {monetized && <StatusPill label={child.subscription ? child.subscription.name : 'No plan'} />}
            </div>
            <p className="text-label text-ink-muted">Grade {child.grade} · Last active: {lastActive}</p>
          </div>
          <Button
            variant="quiet"
            icon="edit"
            onClick={onEdit}
            aria-label={`Edit ${name}`}
            aria-haspopup="dialog"
            className="shrink-0 -mt-1"
          >
            Edit
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <Button
            onClick={onPractise}
            disabled={busy}
            aria-label={`Practise as ${name}`}
            iconEnd="arrow-right"
            className="flex-1 min-w-[140px]"
          >
            Practise
          </Button>
          <Button
            variant="secondary"
            href={`/parent/${child.id}`}
            icon="progress"
            aria-label={`${name}'s progress report`}
            className="flex-1 min-w-[140px]"
          >
            Report
          </Button>
          <Button
            variant="secondary"
            href={chatsHref(child.id)}
            icon="chat"
            aria-label={`${name}'s Sparky chats`}
            className="flex-1 min-w-[140px]"
          >
            {CHATS_TITLE}
          </Button>
        </div>
        {loginFailed && (
          <div className="mt-3">
            <FormMessage>{`We couldn't open ${name}'s practice just now. Please try again.`}</FormMessage>
          </div>
        )}
      </div>

      {/* Today */}
      <div className="px-4 pb-4 tab:px-5 border-t-2 border-line pt-3">
        <div className="flex justify-between gap-3 text-label text-ink-muted mb-1.5">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" size={20} tone="none" />
            Today&apos;s usage
          </span>
          {unlimited
            ? <span className="text-success font-extrabold">Unlimited</span>
            : <span className="font-bold text-ink">{usageLabel}</span>
          }
        </div>
        <div className="ui-meter h-3" role="img" aria-label={`Today's usage: ${usageLabel}`}>
          <div
            className={`h-full motion-safe:transition-[width] ${unlimited ? 'bg-action' : usedPct >= 100 ? 'bg-retry' : usedPct >= 75 ? 'bg-star' : 'bg-action'}`}
            style={{ width: unlimited ? '100%' : `${usedPct}%` }}
          />
        </div>
        {monetized && (
          <p className="text-label text-ink-muted mt-2">
            AI chats today: {child.aiChatMessagesUsedToday} / {child.subscription?.aiChatDailyLimit ?? 5}
          </p>
        )}
      </div>

      {/* Login PIN: set one for a child added here, or replace a forgotten one */}
      <div className="px-4 pb-4 tab:px-5 border-t-2 border-line pt-3">
        {pinEditing ? (
          <div className="space-y-3">
            <PinField
              id={`pin-${child.id}`}
              label={`New 4-digit PIN for ${name}`}
              autoComplete="off"
              value={pinValue}
              onChange={onPinChange}
            />
            <div className="flex items-center gap-3">
              <Button full onClick={onSavePin} disabled={pinValue.length !== 4} loading={pinBusy}>
                Save PIN
              </Button>
              <Button variant="secondary" onClick={onCancelPin} disabled={pinBusy}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="flex-1 min-w-[160px] flex items-start gap-2 text-label text-ink-muted">
              <Icon name={child.hasPin ? 'lock' : 'unlock'} size={20} tone={child.hasPin ? 'success' : 'hint'} className="mt-0.5 text-ink" />
              <span>
                {child.hasPin
                  ? 'Login PIN is set.'
                  : `No login PIN yet. ${name} needs one to log in on their own.`}
              </span>
            </p>
            <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={onOpenPin}>
              {child.hasPin ? 'Change PIN' : 'Set PIN'}
            </Button>
          </div>
        )}
        {pinMsg && (
          pinMsg.ok ? (
            <p className="text-label font-bold text-success mt-2 flex items-center gap-1.5" role="status">
              <Icon name="check" size={20} tone="none" />
              {pinMsg.text}
            </p>
          ) : (
            <div className="mt-2"><FormMessage>{pinMsg.text}</FormMessage></div>
          )
        )}
      </div>

      {monetized && !child.subscriptionId && (
        <div className="px-4 pb-4 tab:px-5 border-t-2 border-line pt-3">
          <Button variant="reward" full href="/pricing" icon="rocket">
            Subscribe to unlock full access
          </Button>
        </div>
      )}

      {/* Remove, out of the way at the bottom */}
      <div className="px-4 pb-2 tab:px-5 border-t-2 border-line pt-2 flex flex-col items-end gap-2">
        {confirming ? (
          <div className="flex items-center flex-wrap justify-end gap-3 py-1">
            <span className="text-label text-ink">Remove {name}?</span>
            <Button
              variant="retry"
              onClick={onConfirmRemove}
              loading={busy}
              aria-label={`Confirm remove ${name}`}
            >
              Yes, remove
            </Button>
            <Button variant="secondary" onClick={onCancelRemove} disabled={busy}>
              Cancel
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAskRemove}
            aria-label={`Remove ${name}`}
            className={quietButtonClass}
          >
            Remove
          </button>
        )}
        {confirming && removeError && (
          <div className="w-full pb-2"><FormMessage>{removeError}</FormMessage></div>
        )}
      </div>
    </Card>
  );
}

// ─── The side pane ───────────────────────────────────────────────────────────

/** The paid plans and their monthly prices, from the plan catalogue (src/lib/billing/plans.ts). */
export const PRICING_LINE = PLAN_ORDER
  .filter((k) => PLANS[k].priceMonthlyPaise > 0)
  .map((k) => `${PLANS[k].name} ${formatRupees(PLANS[k].priceMonthlyPaise)}/mo`)
  .join(' · ');

/**
 * Add a child, the sign-in emails card, "Your plan" (when payments are on),
 * plans (when the old monetization switch is on) and a few plain notes.
 */
export function DashboardSide({
  monetized,
  showAdd,
  emails,
  plan = false,
}: { monetized: boolean; showAdd: boolean; emails?: ReactNode; plan?: boolean }) {
  return (
    <div className="space-y-4">
      {showAdd && (
        <Card as="section" pad="lg" aria-label="Add a child">
          <div className="flex items-start gap-3">
            <IconDisc name="parent" tone="sparky" />
            <div className="min-w-0">
              <h2 className="font-display text-title text-ink">Add a child</h2>
              <p className="text-label text-ink-muted">Create your child&apos;s learning profile</p>
            </div>
          </div>
          <div className="mt-4">
            <Button variant="secondary" full href="/parent/add-child" icon="child">
              Add a child
            </Button>
          </div>
        </Card>
      )}

      {emails}

      {plan && (
        <ListRow href="/parent/plan" icon="badge" title="Your plan" sub="Your family's plan, children and renewal" />
      )}

      {monetized && (
        <ListRow href="/pricing" icon="badge" title="View plans and pricing" sub={PRICING_LINE} />
      )}

      <Card as="section" aria-label="Good to know">
        <SectionTitle as="h2" size="title">Good to know</SectionTitle>
        <ul className="mt-2 space-y-3">
          <li className="flex items-start gap-3 text-label text-ink">
            <Icon name="lock" size={22} tone="success" className="mt-0.5" />
            <span>Set a login PIN so your child can log in on their own.</span>
          </li>
          <li className="flex items-start gap-3 text-label text-ink">
            <Icon name="play" size={22} tone="action" className="mt-0.5" />
            <span>Practise opens MathSpark as your child on this device. Signing out here ends that too.</span>
          </li>
          <li className="flex items-start gap-3 text-label text-ink">
            <Icon name="unlock" size={22} tone="action" className="mt-0.5" />
            <span>
              {`Opening MathSpark as a child locks this page. Your password opens it again, for ${PARENT_UNLOCK_MINUTES} minutes at a time.`}
            </span>
          </li>
          <li className="flex items-start gap-3 text-label text-ink">
            <Icon name="progress" size={22} tone="star" className="mt-0.5" />
            <span>A progress report shows strengths first, every topic, and this week&apos;s practice.</span>
          </li>
        </ul>
      </Card>
    </div>
  );
}
