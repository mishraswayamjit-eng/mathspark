'use client';

import { useState } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Note from '@/components/ui/Note';
import SectionTitle from '@/components/ui/SectionTitle';
import { PLANS, formatRupees, type BillingPeriod } from '@/lib/billing/plans';
import type { BillingSummary, PlanOption } from '@/lib/billing/offers';
import {
  BILLING_OPEN_SOON_LINE,
  billingDate,
  childrenLine,
  optionButton,
  optionCost,
  perPeriod,
  planHoldsLine,
  planStatusLines,
  planTitle,
} from '@/lib/billing/words';
import IconDisc from '../_parts/IconDisc';

// "Your plan" (grown-up area, only with payments on: design/SUBSCRIPTION-PLAN.md,
// Phase 2). Presentational: the page fetches the summary and the dev story
// draws every state (/dev/parents-story?view=plan-*). Plain words, no
// pressure: what the plan is, what it costs and when something happens. Every
// amount comes from the server (src/lib/billing/offers.ts).

export interface PlanViewProps {
  summary: BillingSummary;
  /** A provider can take the payment here (false: "Plans open soon"). */
  canPay: boolean;
  /** The choice being sent, so its button shows the spinner. */
  busy?: string | null;
  /** A short line after a choice (done, or try again). */
  message?: string;
  onChoose?: (option: PlanOption) => void;
  onExtraPlace?: () => void;
  onCancel?: () => void;
}

export function optionKey(o: PlanOption): string {
  return `${o.kind}:${o.planKey}:${o.period}`;
}

function PeriodChoice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex-1 min-h-[48px] rounded-control border-2 px-3 text-label font-extrabold transition-colors ${
        on ? 'bg-action border-[color:var(--fill-outline)] text-white shadow-hard-sm' : 'bg-card border-line text-ink hover:border-line-strong'
      }`}
    >
      {children}
    </button>
  );
}

export default function PlanView({ summary, canPay, busy = null, message = '', onChoose, onExtraPlace, onCancel }: PlanViewProps) {
  const [period, setPeriod] = useState<BillingPeriod>('monthly');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const starting = summary.options.some((o) => o.kind === 'start');
  const options = starting ? summary.options.filter((o) => o.period === period) : summary.options;
  const off = !canPay;

  return (
    <div className="space-y-5 pt-2 tab:pt-4">
      <Card as="section" pop pad="lg" aria-label="Your plan">
        <div className="flex items-start gap-3">
          <IconDisc name="badge" tone="star" />
          <div className="min-w-0">
            <h2 className="font-display text-heading text-ink">{planTitle(summary)}</h2>
            {planStatusLines(summary).map((line) => (
              <p key={line} className="text-body text-ink-muted mt-1">{line}</p>
            ))}
            <p className="text-label font-bold text-ink mt-3">{childrenLine(summary)}</p>
          </div>
        </div>
      </Card>

      {off && <Note title="Plans open soon">{BILLING_OPEN_SOON_LINE}</Note>}

      {options.length > 0 && (
        <section aria-label={starting ? 'Choose a plan' : 'Change your plan'} className="space-y-3">
          <SectionTitle as="h2" size="title">{starting ? 'Choose a plan' : 'Change your plan'}</SectionTitle>
          {starting && (
            <div className="flex gap-2 max-w-[420px]" role="group" aria-label="How to pay">
              <PeriodChoice on={period === 'monthly'} onClick={() => setPeriod('monthly')}>Monthly</PeriodChoice>
              <PeriodChoice on={period === 'yearly'} onClick={() => setPeriod('yearly')}>Yearly, one month free</PeriodChoice>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 tab:grid-cols-2">
            {options.map((o) => (
              <Card key={optionKey(o)} as="section" pad="md" aria-label={`${PLANS[o.planKey].name} plan`} className="flex flex-col">
                <h3 className="font-display text-title text-ink">{PLANS[o.planKey].name}</h3>
                <p className="text-label text-ink-muted mt-0.5">{planHoldsLine(o.planKey)}</p>
                <p className="text-body text-ink mt-2 flex-1">{optionCost(o, summary.renewsAt)}</p>
                <div className="mt-3">
                  <Button
                    full
                    variant={o.kind === 'downgrade' ? 'secondary' : 'primary'}
                    disabled={off || (busy !== null && busy !== optionKey(o))}
                    loading={busy === optionKey(o)}
                    onClick={onChoose ? () => onChoose(o) : undefined}
                  >
                    {optionButton(o)}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {summary.extraPlace && (
        <Card as="section" pad="lg" aria-label="A place for another child">
          <div className="flex items-start gap-3">
            <IconDisc name="child" tone="action" />
            <div className="min-w-0">
              <h2 className="font-display text-title text-ink">A place for another child</h2>
              <p className="text-body text-ink-muted mt-1">
                {`${formatRupees(summary.extraPlace.dueTodayPaise)} today for the rest of this period, then ${perPeriod(summary.extraPlace.pricePaise, summary.period ?? 'monthly')}. You have ${summary.children.extra} of ${summary.children.extraMax} extra places.`}
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Button
              variant="secondary"
              full
              icon="child"
              disabled={off || (busy !== null && busy !== 'extra')}
              loading={busy === 'extra'}
              onClick={onExtraPlace}
            >
              Add a place
            </Button>
          </div>
        </Card>
      )}

      {message && (
        <p className="text-label text-ink text-center" role="status">{message}</p>
      )}

      {summary.canCancel && (
        <Card as="section" pad="lg" aria-label="Stop renewing">
          <h2 className="font-display text-title text-ink">Stop renewing</h2>
          <p className="text-body text-ink-muted mt-1">
            {`Your plan stays open until ${billingDate(summary.renewsAt)}. After that your family moves to the Free plan. Nothing is deleted.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {confirmCancel ? (
              <>
                <Button
                  variant="secondary"
                  disabled={off || (busy !== null && busy !== 'cancel')}
                  loading={busy === 'cancel'}
                  onClick={onCancel}
                >
                  Yes, stop renewing
                </Button>
                <Button variant="quiet" onClick={() => setConfirmCancel(false)}>Keep my plan</Button>
              </>
            ) : (
              <Button variant="quiet" disabled={off} onClick={() => setConfirmCancel(true)}>Stop renewing</Button>
            )}
          </div>
        </Card>
      )}

      <p className="text-caption text-ink-muted text-center">Prices include GST. A plan is for the whole family.</p>
    </div>
  );
}
