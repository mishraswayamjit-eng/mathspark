import type { ReactNode } from 'react';
import Link from 'next/link';
import Sparky from '@/components/Sparky';
import Card from '@/components/ui/Card';
import Highlight from '@/components/ui/Highlight';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';
import { buttonClass } from '@/components/ui/Button';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import AuthRedirect from '@/components/landing/AuthRedirect';
import HeroDemo from '@/components/landing/HeroDemo';
import SectionFade from '@/components/landing/SectionFade';
import StatsBar from '@/components/landing/StatsBar';
import ScrollButton from '@/components/landing/ScrollButton';
import SignInMenu from '@/components/landing/SignInMenu';
import { SIGN_IN_CHOICES } from '@/components/landing/signInChoices';
import Doodles from '@/components/landing/Doodles';
import LivingBoardArt from '@/components/landing/LivingBoardArt';
import TopicFamilies from '@/components/landing/TopicFamilies';
import PencilPath from '@/components/ui/PencilPath';

// ─────────────────────────────────────────────────────────────────────────────
// Data (server-only — never shipped to client JS bundle)
// ─────────────────────────────────────────────────────────────────────────────

const PLANS = [
  {
    id: 'starter', name: 'Starter', icon: 'rocket' as IconName, monthly: 500,
    popular: false,
    features: ['2,505+ practice questions','1 hour / day','3-level hint system','Step-by-step solutions','5 AI tutor chats / day','Progress tracking'],
  },
  {
    id: 'advanced', name: 'Advanced', icon: 'streak' as IconName, monthly: 1500,
    popular: true,
    features: ['Everything in Starter','5 hours / day','Diagnostic quiz','Adaptive difficulty engine','Misconception feedback','25 AI tutor chats / day'],
  },
  {
    id: 'unlimited', name: 'Unlimited', icon: 'trophy' as IconName, monthly: 5000,
    popular: false,
    features: ['Everything in Advanced','Unlimited time / day','100 AI tutor chats / day','Mock test mode (all papers)','Full dashboard & analytics','Parent dashboard','Badges, streaks & XP'],
  },
];

const COMPARISON_ROWS = [
  ['Availability',            '2–3 hours/week, fixed schedule',        '24/7 — whenever your child is ready'],
  ['Personalisation',         "One tutor's experience and instinct",   'AI tracking accuracy, speed & misconceptions across 21 topics'],
  ['Feedback speed',          'After the session or next class',        'Instant — within 1 second of every answer'],
  ['Question bank',           "Limited to tutor's preparation",        '100,000+ richly researched questions, auto-adapting'],
  ['Real exam practice',      "Depends on tutor's access to papers",   'Full IPM 2016–2019 papers with timed simulation'],
  ['Misconception tracking',  'Tutor may miss patterns',               'AI flags repeated errors across sessions automatically'],
  ['Parent visibility',       'Ask the tutor, hope they remember',     'Weekly email report with exact strengths, gaps & study plan'],
  ['Makes tutor MORE effective', '—',                                  'Child arrives at sessions with gaps already identified'],
  ['Cost',                    '₹6,000–8,000/month (3 hrs/week)',       'A fraction — and works alongside your tutor'],
];

const HOW_IT_WORKS = [
  { n: '01', title: 'Try a question, right now',
    body: 'Answer the question above. No sign up, no email — just see how it feels to learn with MathSpark.' },
  { n: '02', title: '2-minute start',
    body: 'Pick your grade and answer 5 quick questions. No timer. We find out what your child already knows and start from there.' },
  { n: '03', title: 'Daily 15-minute practice',
    body: 'Gamified lessons with streaks, XP, and badges. Adaptive questions with 3-level hints and solutions.' },
  { n: '04', title: 'Mock tests, then improve',
    body: 'Full IPM simulations with detailed analytics. Track score improvement week over week.' },
];

const DIFFERENT: Array<{ icon: IconName; tone: IconTone; title: string; body: string }> = [
  { icon: 'lightbulb', tone: 'hint', title: 'Adaptive AI That Learns Your Child',
    body: 'Tracks accuracy, speed, and misconceptions across 21 topics. Serves questions in the sweet spot — challenging enough to grow, easy enough not to frustrate.' },
  { icon: 'check', tone: 'success', title: 'Zero Hallucination. Every Answer Verified.',
    body: '100,000+ questions built from real IPM papers and official answer keys. No AI guessing — no wrong answers ever reach your child.' },
  { icon: 'streak', tone: 'star', title: '3x More Practice Than Worksheets',
    body: 'Gamified streaks, XP, and encouragement keep children practising 93% of the time. Mixed-topic practice doubles retention.' },
];

const FEATURES: Array<{ icon: IconName; title: string; body: string }> = [
  { icon: 'paper', title: 'Real IPM Exam Simulation',
    body: 'Full 40-question, 60-minute mock tests matching exact IPM format with actual 2016–2019 papers.' },
  { icon: 'target', title: 'Adaptive Difficulty Engine',
    body: '70% at current level, 20% review, 10% stretch. Difficulty adjusts in real-time to keep your child in flow.' },
  { icon: 'chat', title: 'Sparky: AI Maths Tutor',
    body: 'Never gives answers — asks guiding questions using the Socratic method to build real mathematical thinking.' },
  { icon: 'mail', title: 'Weekly Parent Reports',
    body: 'Every Sunday: accuracy trends, strongest topics, exact gaps. Share with your tutor — no login required.' },
  { icon: 'search', title: 'Misconception Mapping',
    body: 'Tracks error patterns and explains exactly why wrong answers are wrong. Addresses root causes automatically.' },
  { icon: 'clock', title: 'Speed Drills',
    body: 'Timed drills matching real IPM pace — 90 seconds per question. Builds speed, accuracy, and exam confidence.' },
];

const TESTIMONIALS = [
  { quote: "Our private tutor charges ₹1,800/hour and she's excellent. But she can't be there every morning. MathSpark fills that gap — he practices daily, and his mock scores jumped from 58% to 79% in three weeks.", city: 'Parent, Mumbai' },
  { quote: "I used to spend weekends going through worksheets, not knowing if we were focusing on the right topics. Now MathSpark's weekly report tells me exactly what she needs. It's changed our weekend study completely.", city: 'Parent, Pune' },
  { quote: "My son used to dread math worksheets. Now he asks to 'play MathSpark' every morning before school. His tutor noticed the difference within two weeks. The streak system is magic — 23 days and counting.", city: 'Parent, Bangalore' },
];

const RESEARCH: Array<{ icon: IconName; journal: string; year: string; title: string; body: string; authors: string }> = [
  { icon: 'book', journal: 'American Economic Review', year: '2019',
    title: '2x Learning Growth with Adaptive Practice',
    body: 'A randomised controlled trial of 619 students in India found adaptive maths software improved scores by 0.37 standard deviations — students improved at 2x the rate of the comparison group.',
    authors: 'Muralidharan, Singh & Ganimian (2019).' },
  { icon: 'search', journal: 'Journal of Educational Psychology', year: '2020',
    title: 'Interleaved Practice Doubles Test Scores',
    body: 'A preregistered RCT with 787 students found mixed-topic practice produced scores of 61% versus 37% for sequential practice — effect size d = 0.83.',
    authors: 'Rohrer, Dedrick, Hartwig & Cheung (2020).' },
  { icon: 'badge', journal: 'Educational Psychology Review', year: '2020',
    title: 'Gamification Boosts Learning & Motivation',
    body: 'Meta-analysis found gamification produces effect sizes of g = 0.49 for learning outcomes and g = 0.36 for motivation. Students spend 93% of time on-task with gamified maths.',
    authors: 'Sailer & Homner (2020).' },
];

// ─────────────────────────────────────────────────────────────────────────────
// Layout helpers (Notebook look). Phone: one column. Tablet (`tab`): two-column
// sections. Laptop (`lap`): a wide hero with Sparky and doodles, three across.
// ─────────────────────────────────────────────────────────────────────────────

const WRAP = 'mx-auto w-full max-w-[1200px] px-4 tab:px-8';

function SectionHeading({ children, line, id }: { children: ReactNode; line?: ReactNode; id?: string }) {
  return (
    <div className="text-center mb-10 tab:mb-12 max-w-[760px] mx-auto">
      <h2 id={id} className="font-display text-heading tab:text-display lap:text-stage text-ink leading-tight">{children}</h2>
      {line ? <p className="text-ink-muted text-body mt-3">{line}</p> : null}
    </div>
  );
}

/** A drawn icon on a small square tile, for the cards. */
function IconTile({ name, tone = 'action' }: { name: IconName; tone?: IconTone }) {
  return (
    <span className="w-12 h-12 shrink-0 rounded-tile bg-soft border-2 border-line-strong grid place-items-center text-ink" aria-hidden="true">
      <Icon name={name} size={28} tone={tone} />
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page (Server Component)
// ─────────────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink overflow-x-clip">
      <AuthRedirect />

      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:inline-flex focus:items-center focus:min-h-[48px] focus:px-4 focus:rounded-control focus:bg-card focus:text-ink focus:border-2 focus:border-line-strong focus:shadow-hard-sm focus:text-label focus:font-extrabold">
        Skip to content
      </a>

      {/* ── NAV ─────────────────────────────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 bg-canvas border-b-2 border-line">
        <div className={`${WRAP} min-h-[68px] py-2 flex items-center justify-between gap-2`}>
          <Link href="/" className="flex items-center gap-2 min-h-[48px] min-w-0">
            <span aria-hidden="true"><Sparky size={34} mood="hello" /></span>
            <span className="font-display text-title tab:text-heading text-ink truncate">MathSpark</span>
          </Link>
          <div className="flex items-center gap-1 tab:gap-3 shrink-0">
            {MONETIZATION_ENABLED && (
              <Link href="/pricing" className="hidden tab:inline-flex items-center min-h-[48px] px-2 text-ink text-label font-extrabold hover:text-action transition-colors">Pricing</Link>
            )}
            <SignInMenu />
            <Link href="/start" className={buttonClass({ variant: 'secondary', className: 'px-3 tab:px-4 text-label' })}>
              Try it free
            </Link>
          </div>
        </div>
      </nav>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
      {/* ── HERO ────────────────────────────────────────────────────────────── */}
      <section className="relative">
        <Doodles />
        <div className={`${WRAP} grid gap-12 tab:grid-cols-2 tab:gap-10 lap:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lap:gap-20 items-center pt-10 pb-16 tab:pt-14 lap:pt-20 lap:pb-24`}>
          <div className="min-w-0">
            <h1 className="font-display text-display tab:text-stage lap:text-board text-ink leading-[1.12] mb-4">
              Try a real IPM question<br />
              <Highlight wipe>right now.</Highlight>
            </h1>
            <p className="text-ink-muted text-body lap:text-question leading-relaxed mb-3 max-w-[34rem]">
              No sign up. No email. Just tap an answer and see how adaptive maths practice works.
            </p>
            <p className="text-ink text-label font-extrabold mb-8">For Grades 4 and 5 right now.</p>
            <div className="flex flex-col gap-3 lap:flex-row">
              <Link href="/start" className={buttonClass({ className: 'flex-1 min-h-[56px] gap-2' })}>
                Start practising, free
                <Icon name="arrow-right" size={22} />
              </Link>
              <ScrollButton targetId="how-it-works" className={buttonClass({ variant: 'secondary', className: 'flex-1 min-h-[56px]' })}>
                How It Works
              </ScrollButton>
            </div>
            <p className="text-ink-muted text-caption mt-3">No account needed to start. Create one later to save progress.</p>

            {/* Already signed up: two clear ways back in */}
            <Card className="mt-8">
              <h2 className="text-label font-extrabold text-ink mb-3">Already have an account? Sign in</h2>
              <div className="grid grid-cols-1 gap-3 lap:grid-cols-2">
                {SIGN_IN_CHOICES.map((c) => (
                  <Link key={c.href} href={c.href} className={buttonClass({ variant: 'secondary', className: 'justify-start' })}>
                    <Icon name={c.icon} size={24} tone={c.icon === 'child' ? 'sparky' : 'action'} />
                    {c.label}
                  </Link>
                ))}
              </div>
            </Card>
          </div>

          {/* The demo question, with Sparky as the host */}
          <div className="relative min-w-0 pt-16 lap:pt-20">
            <span className="absolute top-0 left-2 lap:-left-6 z-10" aria-hidden="true">
              <Sparky mood="hello" size={84} idle className="lap:hidden" />
              <Sparky mood="hello" size={116} idle className="hidden lap:block" />
            </span>
            <HeroDemo />
          </div>
        </div>
      </section>

      {/* ── TRUST NUMBERS ─────────────────────────────────────────────────────── */}
      <StatsBar />

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-16 tab:py-20 scroll-mt-20">
        <div className={WRAP}>
          <SectionFade>
            <SectionHeading>How it works</SectionHeading>
          </SectionFade>
          <div className="relative">
            {/* The pencil line joining the steps (laptop, four across) */}
            <div className="hidden lap:block absolute left-[12%] right-[12%] top-[34px]" aria-hidden="true">
              <PencilPath viewBox="0 0 900 24" d="M0 12C150 -2 300 26 450 12S750 -2 900 12" height={24} preserveAspectRatio="none" tone="ink" strokeWidth={2.5} />
            </div>
            <ol className="relative grid gap-6 tab:grid-cols-2 lap:grid-cols-4">
              {HOW_IT_WORKS.map((s, i) => (
                <li key={s.n}>
                  <SectionFade delay={i * 80} className="h-full">
                    <Card pad="lg" pop={i === 0} className="h-full flex gap-4 tab:block">
                      <span className="w-12 h-12 shrink-0 tab:mb-4 rounded-full bg-hl border-2 border-line-strong grid place-items-center font-display text-title text-ink tabular-nums" aria-hidden="true">
                        {s.n}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-ink font-extrabold text-body mb-1">{s.title}</h3>
                        <p className="text-ink-muted text-label leading-relaxed">{s.body}</p>
                      </div>
                    </Card>
                  </SectionFade>
                </li>
              ))}
            </ol>
          </div>
          <SectionFade delay={320}>
            <div className="mt-10 text-center">
              <Link href="/start" className={buttonClass({ className: 'px-8 min-h-[56px]' })}>
                Start the free 5-question quiz
              </Link>
              <p className="text-ink-muted text-caption mt-3">Takes 2 minutes. No sign up needed. For Grades 4 and 5 right now.</p>
            </div>
          </SectionFade>
        </div>
      </section>

      {/* ── LIVING MATHS: a look at "Explain it to me" ────────────────────────── */}
      <section className="py-16 tab:py-20 border-t-2 border-dashed border-line">
        <div className={`${WRAP} grid gap-10 tab:grid-cols-2 lap:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center`}>
          <SectionFade>
            <h2 className="font-display text-heading tab:text-display lap:text-stage text-ink leading-tight mb-4">
              Stuck? Watch the working, <Highlight wrap>one line at a time</Highlight>
            </h2>
            <p className="text-ink-muted text-body lap:text-question leading-relaxed mb-3">
              Tap &ldquo;Explain it to me&rdquo; and the working appears on a board, line by line, ending with a check you can see.
            </p>
            <p className="text-ink text-label font-extrabold">On many Grade 5 questions.</p>
          </SectionFade>
          <SectionFade delay={100}>
            <Card family="algebra" tape="topic" pad="sm" className="tab:p-6 lap:p-8">
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="ui-chip">Explain it to me</span>
                <span aria-hidden="true"><Sparky mood="thinking" size={44} /></span>
              </div>
              <LivingBoardArt />
            </Card>
          </SectionFade>
        </div>
      </section>

      {/* ── TOPICS BY FAMILY ──────────────────────────────────────────────────── */}
      <section className="py-16 tab:py-20 border-t-2 border-dashed border-line">
        <div className={WRAP}>
          <SectionFade>
            <SectionHeading line="Each family of topics has its own colour and sticker.">
              The topics, family by family
            </SectionHeading>
          </SectionFade>
          <SectionFade delay={80}>
            <TopicFamilies />
          </SectionFade>
        </div>
      </section>

      {/* ── WHY MATHSPARK ─────────────────────────────────────────────────────── */}
      <section className="py-16 tab:py-20 border-t-2 border-dashed border-line">
        <div className={WRAP}>
          <SectionFade>
            <SectionHeading>What makes MathSpark different</SectionHeading>
          </SectionFade>
          <div className="grid gap-6 tab:grid-cols-3">
            {DIFFERENT.map((card, i) => (
              <SectionFade key={card.title} delay={i * 100} className="h-full">
                <Card pad="lg" pop={i === 1} className="h-full flex flex-col">
                  <div className="mb-4"><IconTile name={card.icon} tone={card.tone} /></div>
                  <h3 className="text-ink font-extrabold text-body mb-2 leading-tight">{card.title}</h3>
                  <p className="text-ink-muted text-label leading-relaxed flex-1">{card.body}</p>
                </Card>
              </SectionFade>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOR PARENTS: comparison, features, what parents say, research ──────── */}
      <section id="parents" className="py-16 tab:py-20 border-t-2 border-dashed border-line">
        <div className={WRAP}>
          <SectionFade>
            <SectionHeading line={<>Even ₹2,000/hour tutors can&apos;t adapt in real-time, track every misconception, or be available at 6 AM when your child is sharpest.</>}>
              How MathSpark compares to private tutoring
            </SectionHeading>
          </SectionFade>

          {/* Phone: one card per row of the comparison */}
          <SectionFade delay={100}>
            <ul className="grid gap-3 tab:hidden">
              {COMPARISON_ROWS.map(([feature, tutor, ms]) => (
                <li key={feature} className="ui-card p-4">
                  <h3 className="text-ink font-extrabold text-body mb-2">{feature}</h3>
                  <dl className="grid gap-2 text-label">
                    <div>
                      <dt className="text-caption font-bold text-ink-muted">Private Tutor</dt>
                      <dd className="text-ink-muted">{tutor}</dd>
                    </div>
                    <div className="rounded-note bg-action-soft px-3 py-2">
                      <dt className="text-caption font-extrabold text-ink">MathSpark</dt>
                      <dd className="text-ink font-bold">{ms}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            {/* Tablet and laptop: the table */}
            <div className="hidden tab:block rounded-card border-2 border-line-strong bg-card shadow-hard overflow-hidden">
              <table className="w-full text-label">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[30%]" />
                  <col className="w-[42%]" />
                </colgroup>
                <thead>
                  <tr className="bg-soft border-b-2 border-line-strong">
                    <th className="text-left px-4 py-3"><span className="sr-only">Feature</span></th>
                    <th className="px-4 py-3 text-ink-muted font-bold text-center text-label">
                      Private Tutor<br /><span className="font-normal text-caption text-ink-muted">₹1,500–2,000/hr</span>
                    </th>
                    <th className="px-4 py-3 text-ink font-extrabold text-center text-label bg-action-soft">MathSpark</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map(([feature, tutor, ms]) => (
                    <tr key={feature} className="border-t-2 border-line">
                      <td className="px-4 py-3 text-ink font-bold">{feature}</td>
                      <td className="px-4 py-3 text-ink-muted text-center">{tutor}</td>
                      <td className="px-4 py-3 text-ink font-bold text-center bg-action-soft/60">{ms}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionFade>

          {/* Features */}
          <div className="mt-20">
            <SectionFade>
              <SectionHeading>Everything your child needs to ace the IPM</SectionHeading>
            </SectionFade>
            <div className="grid gap-6 tab:grid-cols-2 lap:grid-cols-3">
              {FEATURES.map((f, i) => (
                <SectionFade key={f.title} delay={(i % 3) * 80} className="h-full">
                  <Card pad="lg" className="h-full flex gap-4">
                    <IconTile name={f.icon} />
                    <div className="min-w-0">
                      <h3 className="text-ink font-extrabold text-body mb-1.5 leading-tight">{f.title}</h3>
                      <p className="text-ink-muted text-label leading-relaxed">{f.body}</p>
                    </div>
                  </Card>
                </SectionFade>
              ))}
            </div>
          </div>

          {/* Testimonials */}
          <div className="mt-20">
            <SectionFade>
              <SectionHeading>What parents are saying</SectionHeading>
            </SectionFade>
            <div className="grid gap-6 tab:grid-cols-2 lap:grid-cols-3">
              {TESTIMONIALS.map((t, i) => (
                <SectionFade key={t.city} delay={i * 100} className="h-full">
                  <Card pad="lg" pop={i === 0} className="h-full flex flex-col">
                    <div className="flex gap-1 mb-3 text-ink" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((k) => <Icon key={k} name="star" size={20} tone="star" />)}
                    </div>
                    <p className="text-ink-muted text-label leading-relaxed italic flex-1">&ldquo;{t.quote}&rdquo;</p>
                    <p className="text-ink text-caption mt-4 font-bold">— {t.city}</p>
                  </Card>
                </SectionFade>
              ))}
            </div>
          </div>

          {/* Research */}
          <div id="research" className="mt-20 scroll-mt-20">
            <SectionFade>
              <div className="text-center mb-10 tab:mb-12">
                <p className="mb-3"><Stamp tone="action" tilt={false}>Peer-Reviewed Evidence</Stamp></p>
                <h2 className="font-display text-heading tab:text-display lap:text-stage text-ink leading-tight">
                  Don&apos;t take our word for it. Read the research.
                </h2>
              </div>
            </SectionFade>
            <div className="grid gap-6 tab:grid-cols-2 lap:grid-cols-3">
              {RESEARCH.map((r, i) => (
                <SectionFade key={r.title} delay={i * 100} className="h-full">
                  <Card pad="lg" className="h-full flex flex-col">
                    <div className="flex items-start gap-3 mb-3">
                      <IconTile name={r.icon} tone="hint" />
                      <div>
                        <p className="text-ink text-label font-extrabold leading-tight">{r.journal}</p>
                        <p className="text-ink-muted text-caption">{r.year}</p>
                      </div>
                    </div>
                    <h3 className="text-ink font-extrabold text-body mb-2 leading-tight">{r.title}</h3>
                    <p className="text-ink-muted text-label leading-relaxed flex-1">{r.body}</p>
                    <p className="text-ink-muted text-caption mt-3 italic">{r.authors}</p>
                  </Card>
                </SectionFade>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── PRICING ───────────────────────────────────────────────────────────── */}
      {MONETIZATION_ENABLED && (
        <section className="py-16 tab:py-20 border-t-2 border-dashed border-line">
          <div className={WRAP}>
            <SectionFade>
              <SectionHeading line={<>Start free — upgrade when you&apos;re ready. No card required.</>}>
                Simple, honest pricing.
              </SectionHeading>
            </SectionFade>
            <div className="grid gap-6 tab:grid-cols-3">
              {PLANS.map((plan, i) => (
                <SectionFade key={plan.id} delay={i * 100} className="h-full">
                  <Card pad="none" pop={plan.popular} className="h-full flex flex-col overflow-hidden">
                    {plan.popular && (
                      <div className="bg-star text-ink text-caption font-extrabold text-center py-1.5 border-b-2 border-[color:var(--fill-outline)]">Most Popular</div>
                    )}
                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Icon name={plan.icon} size={26} tone="star" />
                        <span className="text-ink font-extrabold text-title">{plan.name}</span>
                      </div>
                      <div className="flex items-baseline gap-1 mb-5">
                        <span className="font-display text-display text-ink">₹{plan.monthly.toLocaleString('en-IN')}</span>
                        <span className="text-ink-muted text-label">/mo</span>
                      </div>
                      <ul className="space-y-2 flex-1 mb-5">
                        {plan.features.map(f => (
                          <li key={f} className="flex items-start gap-2 text-label text-ink-muted">
                            <Icon name="check" size={18} tone="success" className="mt-0.5 text-success" /> {f}
                          </li>
                        ))}
                      </ul>
                      <Link href="/start" className={buttonClass({ variant: plan.popular ? 'primary' : 'secondary', full: true })}>
                        Start Free
                      </Link>
                    </div>
                  </Card>
                </SectionFade>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── FINAL CTA ─────────────────────────────────────────────────────────── */}
      <section className="py-16 tab:py-20 px-4">
        <SectionFade>
          <Card pop tape pad="lg" className="max-w-[820px] mx-auto tab:px-10 tab:py-12 tab:grid tab:grid-cols-[auto_minmax(0,1fr)] tab:gap-8 tab:items-center text-center tab:text-left">
            <span className="flex justify-center mb-4 tab:mb-0" aria-hidden="true">
              <Sparky mood="cheering" size={120} />
            </span>
            <div>
              <h2 className="font-display text-heading tab:text-display text-ink mb-3 leading-tight">
                See it for yourself in 2 minutes.
              </h2>
              <p className="text-ink-muted text-body mb-6 max-w-[32rem] mx-auto tab:mx-0">
                Pick your grade, answer 5 questions, and get a personalised learning path. No sign up needed. For Grades 4 and 5 right now.
              </p>
              <Link href="/start" className={buttonClass({ className: 'px-8 min-h-[56px]' })}>
                Start the free quiz
              </Link>
              <p className="text-ink-muted text-caption mt-3">No account required. Save progress later.</p>
            </div>
          </Card>
        </SectionFade>
      </section>
      </main>

      {/* ── FOOTER ────────────────────────────────────────────────────────────── */}
      <footer className="bg-ink [--focus-ring:var(--color-focus-ring-dark)] px-4 tab:px-8 py-10 text-center">
        <div className="flex items-center justify-center gap-2 mb-3 [--sparky-line:white]">
          <span aria-hidden="true"><Sparky size={30} mood="hello" /></span>
          <span className="text-white font-display text-title">MathSpark</span>
        </div>
        <p className="text-white/80 text-caption mb-1">Built by mathletes and educationists for IPM &amp; Olympiad aspirants.</p>
        <p className="text-white/80 text-caption mb-5">
          100,000+ researched questions · 4 years of real papers · Zero hallucination · Adaptive AI
        </p>
        <div className="flex flex-wrap justify-center items-center gap-x-5 tab:gap-x-6 text-white/90 text-label font-bold mb-5 [&>a]:inline-flex [&>a]:items-center [&>a]:min-h-[48px]">
          {MONETIZATION_ENABLED && (
            <Link href="/pricing"     className="hover:text-white transition-colors">Pricing</Link>
          )}
          <Link href="/start"         className="hover:text-white transition-colors">Try it free</Link>
          <Link href="/student/login" className="hover:text-white transition-colors">Student sign in</Link>
          <Link href="/auth/login"    className="hover:text-white transition-colors">Parent sign in</Link>
          <a href="#"                 className="hover:text-white transition-colors">Privacy</a>
          <a href="#"                 className="hover:text-white transition-colors">Terms</a>
          <a href="mailto:hello@mathspark.app" className="hover:text-white transition-colors">Contact</a>
        </div>
        <p className="text-white/80 text-caption">© 2026 MathSpark. Research citations available on request.</p>
      </footer>

    </div>
  );
}
