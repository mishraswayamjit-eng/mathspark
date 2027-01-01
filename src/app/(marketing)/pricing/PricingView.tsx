'use client';

import { useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button, { buttonClass } from '@/components/ui/Button';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import SectionTitle from '@/components/ui/SectionTitle';
import { WidePage } from '@/components/ui/PageColumn';
import { PUBLIC_QUESTION_FLOOR_TEXT } from '@/lib/seo/bankFacts';

// The pricing page itself (Notebook look). page.tsx decides whether it is shown
// (the monetization switch); the dev story renders it directly. Change no price
// or plan here without the owner. Promises the code does not keep were removed
// (no free trial, refund, sibling discount, proration or "100 AI chats a day"
// exists in the code, and the coaching price comparison had no source): see
// docs/mathspark-discovery-progress.md. The subscription design for Release 4
// replaces this page.
//
//   Phone     one column: the offer and the Monthly / Annual choice, the three
//             plans, the comparison, questions, the last call
//   Tablet    the three plans side by side; questions and the last call side by side
//   Laptop    the same, wider, in a centred 1240px page
//
// The popular plan is the one emphasised card (pop, with its badge on the top
// edge; no tape, so the badge has the edge to itself). Ticks are drawn.

interface Plan {
  id: string;
  icon: IconName;
  tone: IconTone;
  name: string;
  monthly: number;
  annual: number;
  annualMonthly: number;
  popular: boolean;
  features: string[];
  locked: string[];
}

// ── Plan data ──────────────────────────────────────────────────────────────

const PLANS: Plan[] = [
  {
    id:      'starter',
    icon:    'sparkle',
    tone:    'success',
    name:    'Starter',
    monthly: 500,
    annual:  4800,
    annualMonthly: 400,
    popular: false,
    features: [
      `${PUBLIC_QUESTION_FLOOR_TEXT}+ practice questions`,
      '1 hour / day',
      '3-level hint system',
      'Step-by-step solutions',
      '5 AI tutor chats / day',
      'Progress tracking',
    ],
    locked: [
      'Diagnostic quiz',
      'Adaptive difficulty',
      'Misconception feedback',
      'Mock test mode',
      'Parent dashboard',
      'Badges & streaks',
    ],
  },
  {
    id:      'advanced',
    icon:    'rocket',
    tone:    'action',
    name:    'Advanced',
    monthly: 1500,
    annual:  14400,
    annualMonthly: 1200,
    popular: true,
    features: [
      'Everything in Starter',
      '5 hours / day',
      'Diagnostic quiz',
      'Adaptive difficulty engine',
      'Misconception feedback',
      'Mock test mode',
      '25 AI tutor chats / day',
    ],
    locked: [
      'Full dashboard & analytics',
      'Parent dashboard',
      'Badges & streaks',
    ],
  },
  {
    id:      'unlimited',
    icon:    'trophy',
    tone:    'star',
    name:    'Unlimited',
    monthly: 5000,
    annual:  48000,
    annualMonthly: 4000,
    popular: false,
    features: [
      'Everything in Advanced',
      'Unlimited time / day',
      'Mock test mode (all tests)',
      'Full dashboard & analytics',
      'Parent dashboard',
      'Badges, streaks & XP',
    ],
    locked: [],
  },
];

// Questions and answers: none yet. Every earlier answer promised something the code
// does not do (a 7-day trial, proration, sibling discount, refunds, what happens at
// expiry). Add one back only when it is true.
const FAQS: Array<{ q: string; a: string }> = [];

const COMPARISON_ROWS = [
  { feature: 'Practice questions',      starter: `${PUBLIC_QUESTION_FLOOR_TEXT}+`, advanced: `${PUBLIC_QUESTION_FLOOR_TEXT}+`, unlimited: `${PUBLIC_QUESTION_FLOOR_TEXT}+` },
  { feature: 'Daily time limit',        starter: '1 hour',   advanced: '5 hours',  unlimited: 'Unlimited' },
  { feature: 'Hint system',             starter: true,        advanced: true,        unlimited: true },
  { feature: 'Step-by-step solutions',  starter: true,        advanced: true,        unlimited: true },
  { feature: 'Diagnostic quiz',         starter: false,       advanced: true,        unlimited: true },
  { feature: 'Adaptive difficulty',     starter: false,       advanced: true,        unlimited: true },
  { feature: 'Misconception feedback',  starter: false,       advanced: true,        unlimited: true },
  { feature: 'Progress tracking',       starter: true,        advanced: true,        unlimited: true },
  { feature: 'Full dashboard',          starter: false,       advanced: false,       unlimited: true },
  { feature: 'Mock test mode',          starter: false,       advanced: true,        unlimited: true },
  { feature: 'Parent dashboard',        starter: false,       advanced: false,       unlimited: true },
  { feature: 'Badges & streaks',        starter: false,       advanced: false,       unlimited: true },
];

function Check() {
  return (
    <span className="inline-flex text-success">
      <Icon name="check" size={20} tone="success" />
      <span className="sr-only">Included</span>
    </span>
  );
}
function Cross() {
  return (
    <span className="inline-flex text-ink-muted">
      <Icon name="close" size={18} tone="none" />
      <span className="sr-only">Not included</span>
    </span>
  );
}
function Cell({ v }: { v: boolean | string }) {
  if (typeof v === 'string') return <span className="text-ink font-bold text-label">{v}</span>;
  return v ? <Check /> : <Cross />;
}

/** One half of the Monthly / Annual choice: a 48px button that shows which is picked. */
function BillingChoice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex-1 min-h-[48px] rounded-control border-2 px-3 text-label font-extrabold transition-colors flex items-center justify-center gap-2 ${
        on ? 'bg-action border-[color:var(--fill-outline)] text-white shadow-hard-sm' : 'bg-card border-line text-ink hover:border-line-strong'
      }`}
    >
      {children}
    </button>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <Icon
      name="chevron-down"
      size={22}
      tone="none"
      className={`text-ink-muted motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
    />
  );
}

export default function PricingView() {
  const [annual,      setAnnual]      = useState(false);
  const [openFaq,     setOpenFaq]     = useState<number | null>(null);
  const [showCompare, setShowCompare] = useState(false);

  return (
    <WidePage>
      <div className="min-h-screen bg-paper animate-fade-in">
        <div className="mx-auto w-full max-w-[1240px] tab:max-w-[1304px] lap:max-w-[1336px]">
          <div className="tab:px-4 lap:px-8">
            <PageHeader
              title="MathSpark"
              subtitle="Plans and pricing"
              backHref="/"
              backLabel="Back to the front page"
              right={<Button variant="secondary" href="/auth/login">Sign in</Button>}
            />
          </div>

          <div className="px-4 pt-6 pb-20 tab:px-8 tab:pt-4 lap:px-12 space-y-8 tab:space-y-10">
            {/* Hero */}
            <div className="text-center mx-auto max-w-[680px]">
              <h2 className="font-display text-heading tab:text-display text-ink">
                Choose a plan
              </h2>
              <p className="text-label tab:text-body text-ink-muted mt-2 max-w-[44ch] mx-auto">
                Maths practice and IPM prep for Grades 4–5, any time your child is ready.
              </p>

              {/* Monthly / Annual choice */}
              <div className="flex gap-2 mt-5 mx-auto max-w-[420px]" role="group" aria-label="How to pay">
                <BillingChoice on={!annual} onClick={() => setAnnual(false)}>Monthly</BillingChoice>
                <BillingChoice on={annual} onClick={() => setAnnual(true)}>
                  Annual
                  <span className="bg-star text-ink text-caption px-2 py-0.5 rounded-full border-2 border-[color:var(--fill-outline)]">Save 20%</span>
                </BillingChoice>
              </div>
            </div>

            {/* Plan cards: stacked on a phone, side by side from `tab` */}
            <div className="grid grid-cols-1 gap-5 tab:grid-cols-3 tab:gap-4 lap:gap-6 items-stretch pt-2">
              {PLANS.map((plan) => (
                <Card
                  key={plan.id}
                  as="section"
                  pad="none"
                  pop={plan.popular}
                  className="relative flex flex-col"
                  aria-label={`${plan.name} plan`}
                >
                  <div className="p-4 tab:p-5 lap:p-6 flex flex-col flex-1">
                    {plan.popular && (
                      <p className="absolute -top-3.5 left-4 inline-flex items-center gap-1.5 rounded-full border-2 border-[color:var(--fill-outline)] bg-star px-3 py-0.5 text-caption font-extrabold text-ink">
                        <Icon name="star" size={16} tone="none" />
                        Most popular
                      </p>
                    )}
                    <div className="flex items-center gap-2.5 mb-2">
                      <span
                        className="w-11 h-11 shrink-0 rounded-full bg-soft border-2 border-line-strong grid place-items-center text-ink"
                        aria-hidden="true"
                      >
                        <Icon name={plan.icon} size={24} tone={plan.tone} />
                      </span>
                      <h3 className="font-display text-heading text-ink">{plan.name}</h3>
                    </div>
                    <div className="flex items-baseline flex-wrap gap-x-1 gap-y-1">
                      <span className="font-display text-display text-ink">
                        ₹{annual ? plan.annualMonthly.toLocaleString('en-IN') : plan.monthly.toLocaleString('en-IN')}
                      </span>
                      <span className="text-label text-ink-muted">/mo</span>
                      {annual && (
                        <span className="text-caption px-2 py-0.5 rounded-full ml-2 bg-soft text-ink border-2 border-line">
                          ₹{plan.annual.toLocaleString('en-IN')}/yr
                        </span>
                      )}
                    </div>

                    <ul className="mt-4 space-y-2 flex-1">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-label text-ink">
                          <span className="shrink-0 mt-px"><Check /></span>
                          {f}
                        </li>
                      ))}
                      {plan.locked.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-label text-ink-muted">
                          <span className="shrink-0 mt-0.5"><Cross /></span>
                          {f}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-5">
                      <Button full href="/auth/register" variant={plan.popular ? 'primary' : 'secondary'}>
                        Get started
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Feature comparison table */}
            <div className="mx-auto max-w-[880px]">
              <button
                type="button"
                onClick={() => setShowCompare(!showCompare)}
                aria-expanded={showCompare}
                className={buttonClass({ variant: 'secondary', full: true, className: 'justify-between text-left' })}
              >
                <span>Compare all features</span>
                <Chevron open={showCompare} />
              </button>

              {showCompare && (
                <Card pad="none" className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-soft border-b-2 border-line">
                        <th scope="col" className="text-left px-3 py-2.5 text-caption font-extrabold text-ink-muted">Feature</th>
                        {PLANS.map((plan) => (
                          <th key={plan.id} scope="col" className="text-center px-2 py-2.5 text-caption font-extrabold text-ink">
                            <span className="inline-flex flex-col items-center gap-0.5">
                              <Icon name={plan.icon} size={22} tone={plan.tone} />
                              {plan.name}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARISON_ROWS.map((row, i) => (
                        <tr key={i} className={i % 2 === 0 ? 'bg-card' : 'bg-soft'}>
                          <th scope="row" className="text-left px-3 py-2.5 text-label font-bold text-ink">{row.feature}</th>
                          <td className="text-center px-2 py-2.5"><Cell v={row.starter} /></td>
                          <td className="text-center px-2 py-2.5"><Cell v={row.advanced} /></td>
                          <td className="text-center px-2 py-2.5"><Cell v={row.unlimited} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              )}
            </div>

            {/* FAQ and the last call: stacked on a phone, side by side from `tab` */}
            <div className={FAQS.length > 0
              ? 'grid grid-cols-1 gap-8 tab:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] tab:gap-6 lap:gap-10 items-start'
              : 'mx-auto max-w-[560px]'}>
              {FAQS.length > 0 && <div className="min-w-0">
                <SectionTitle>Frequently asked questions</SectionTitle>
                <div className="space-y-2 mt-3">
                  {FAQS.map((faq, i) => (
                    <div key={i} className="bg-card border-2 border-line rounded-card overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(openFaq === i ? null : i)}
                        aria-expanded={openFaq === i}
                        className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 text-left text-ink font-extrabold text-label hover:bg-soft transition-colors"
                      >
                        <span>{faq.q}</span>
                        <Chevron open={openFaq === i} />
                      </button>
                      {openFaq === i && (
                        <p className="px-4 py-3 text-label text-ink bg-soft border-t-2 border-line">{faq.a}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>}

              {/* CTA footer */}
              <div className={`bg-ink [--focus-ring:var(--color-focus-ring-dark)] rounded-card border-2 border-line-strong p-6 text-center${FAQS.length > 0 ? ' tab:mt-[60px]' : ''}`}>
                <p className="text-white font-display text-heading mb-1">Ready to get started?</p>
                <p className="text-white/70 text-label mb-4">Maths practice and IPM prep for Grades 4–5</p>
                <Link href="/auth/register" className={buttonClass({ full: true, className: 'border-white' })}>
                  Get started
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </WidePage>
  );
}
