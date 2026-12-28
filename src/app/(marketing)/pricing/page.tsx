'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button, { buttonClass } from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';

// ── Plan data ──────────────────────────────────────────────────────────────

const PLANS = [
  {
    id:      'starter',
    emoji:   '🌱',
    name:    'Starter',
    monthly: 500,
    annual:  4800,
    annualMonthly: 400,
    popular: false,
    features: [
      '6,797+ practice questions',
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
    emoji:   '⚡',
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
    emoji:   '🏆',
    name:    'Unlimited',
    monthly: 5000,
    annual:  48000,
    annualMonthly: 4000,
    popular: false,
    features: [
      'Everything in Advanced',
      'Unlimited time / day',
      '100 AI tutor chats / day',
      'Mock test mode (all papers)',
      'Full dashboard & analytics',
      'Parent dashboard',
      'Badges, streaks & XP',
      'Monthly new content',
    ],
    locked: [],
  },
];

const FAQS = [
  { q: 'Is there a free trial?',            a: 'Yes! All plans come with a 7-day free trial. No payment required to start.' },
  { q: 'Can I switch plans?',               a: "Yes, upgrade or downgrade anytime. We'll prorate the difference automatically." },
  { q: 'What happens when my plan expires?',a: "You keep all your progress but can't practise new questions until you renew." },
  { q: 'Do you offer sibling discounts?',   a: 'Yes! Get 50% off for a second child on the same parent account.' },
  { q: 'Can I get a refund?',               a: "Full refund within 7 days if you're not satisfied — no questions asked." },
];

const COMPARISON_ROWS = [
  { feature: 'Practice questions',      starter: '6,797+',   advanced: '6,797+',   unlimited: '6,797+' },
  { feature: 'Daily time limit',        starter: '1 hour',   advanced: '5 hours',  unlimited: 'Unlimited' },
  { feature: 'Hint system',             starter: true,        advanced: true,        unlimited: true },
  { feature: 'Step-by-step solutions',  starter: true,        advanced: true,        unlimited: true },
  { feature: 'AI tutor chats / day',    starter: '5',         advanced: '25',        unlimited: '100' },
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
  return <span className="text-success font-extrabold"><span aria-hidden="true">✓</span><span className="sr-only">Included</span></span>;
}
function Cross() {
  return <span className="text-ink-muted"><span aria-hidden="true">✕</span><span className="sr-only">Not included</span></span>;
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
        on ? 'bg-action border-ink text-white' : 'bg-card border-line text-ink hover:border-ink'
      }`}
    >
      {children}
    </button>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`}
      width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
    >
      <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function PricingPage() {
  const router = useRouter();
  const [annual,      setAnnual]      = useState(false);
  const [openFaq,     setOpenFaq]     = useState<number | null>(null);
  const [showCompare, setShowCompare] = useState(false);

  // Monetization OFF → pricing is hidden; bounce to the home page.
  useEffect(() => {
    if (!MONETIZATION_ENABLED) router.replace('/');
  }, [router]);
  if (!MONETIZATION_ENABLED) return null;

  return (
    <div className="min-h-screen bg-paper pb-20">
      <PageHeader
        title="MathSpark"
        subtitle="Plans and pricing"
        backHref="/"
        backLabel="Back to the front page"
        right={<Button variant="secondary" href="/auth/login">Sign in</Button>}
      />

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-6">
        {/* Hero */}
        <div className="text-center">
          <h2 className="font-display text-heading text-ink">
            IPM prep that actually works — for a fraction of coaching costs
          </h2>
          <p className="text-label text-ink-muted mt-2 max-w-sm mx-auto">
            One coaching session = ₹1,500. MathSpark gives you more for less.
          </p>

          {/* Monthly / Annual choice */}
          <div className="flex gap-2 mt-5" role="group" aria-label="How to pay">
            <BillingChoice on={!annual} onClick={() => setAnnual(false)}>Monthly</BillingChoice>
            <BillingChoice on={annual} onClick={() => setAnnual(true)}>
              Annual
              <span className="bg-star text-ink text-caption px-2 py-0.5 rounded-full border-2 border-ink">Save 20%</span>
            </BillingChoice>
          </div>
        </div>

        {/* Plan cards */}
        <div className="space-y-4">
          {PLANS.map((plan) => (
            <Card key={plan.id} as="section" pad="none" pop={plan.popular} className="overflow-hidden" aria-label={`${plan.name} plan`}>
              {plan.popular && (
                <div className="bg-star text-ink text-caption text-center py-1.5 border-b-2 border-ink">
                  <span aria-hidden="true">⭐ </span>Most popular
                </div>
              )}
              <div className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-heading" aria-hidden="true">{plan.emoji}</span>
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

                <ul className="mt-4 space-y-1.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-label text-ink">
                      <span className="shrink-0"><Check /></span>
                      {f}
                    </li>
                  ))}
                  {plan.locked.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-label text-ink-muted">
                      <span className="shrink-0"><Cross /></span>
                      {f}
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  <Button full href="/auth/register" variant={plan.popular ? 'primary' : 'secondary'}>
                    Start free trial
                  </Button>
                </div>
                <p className="text-center text-caption text-ink-muted mt-2">7-day free trial · No card required</p>
              </div>
            </Card>
          ))}
        </div>

        {/* Value comparison */}
        <div className="ui-hint">
          <p className="text-label">
            <span aria-hidden="true">💡 </span><strong>Compare:</strong> Private coaching costs ₹18,000/month for 3 sessions/week.
            MathSpark Unlimited gives you 24/7 AI-powered practice, adaptive learning, and detailed analytics
            for <strong>₹5,000/month</strong> — <strong>72% less than coaching</strong>, available anytime.
          </p>
        </div>

        {/* Feature comparison table */}
        <div>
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
                  <tr className="bg-soft">
                    <th scope="col" className="text-left px-3 py-2 text-caption text-ink-muted">Feature</th>
                    {PLANS.map((plan) => (
                      <th key={plan.id} scope="col" className="text-center px-2 py-2 text-caption text-ink">
                        <span aria-hidden="true">{plan.emoji}</span>
                        <span className="sr-only">{plan.name}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row, i) => (
                    <tr key={i} className={i % 2 === 0 ? 'bg-card' : 'bg-soft'}>
                      <th scope="row" className="text-left px-3 py-2 text-caption text-ink">{row.feature}</th>
                      <td className="text-center px-2 py-2"><Cell v={row.starter} /></td>
                      <td className="text-center px-2 py-2"><Cell v={row.advanced} /></td>
                      <td className="text-center px-2 py-2"><Cell v={row.unlimited} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        {/* FAQ */}
        <div>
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
        </div>

        {/* CTA footer */}
        <div className="bg-ink rounded-card p-6 text-center">
          <p className="text-white font-display text-heading mb-1">Ready to get started?</p>
          <p className="text-white/70 text-label mb-4">Join thousands of Grade 4 students mastering IPM maths</p>
          <Link href="/auth/register" className={buttonClass({ full: true, className: 'border-white' })}>
            Start free trial
          </Link>
          <p className="text-white/70 text-caption mt-3">7-day free trial · No card required · Cancel anytime</p>
        </div>
      </div>
    </div>
  );
}
