import { SUPPORT_EMAIL } from '@/lib/contact';
import type { ReactNode } from 'react';
import type { Metadata } from 'next';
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
import { publishedPageMetadata, seoConfig, serializeJsonLd, siteJsonLd } from '@/lib/seo/site';
import { PUBLIC_QUESTION_FLOOR_TEXT } from '@/lib/seo/bankFacts';

// Title, description, the preferred address and indexing (src/lib/seo/site.ts). Every
// word must stay true of the app: Grades 4 and 5 are the supported grades
// (SUPPORTED_GRADES), mock tests are timed, and /start is a free five-question quiz
// that needs no sign-up (QUIZ_LENGTH).
export const metadata: Metadata = publishedPageMetadata('/', {
  title: 'IPM Maths Practice & Mock Tests for Class 4 & 5 | MathSpark',
  description:
    'Prepare for IPM with maths questions for Classes 4 and 5, timed mock tests and step-by-step solutions. Try a free 5-question quiz.',
});

// ─────────────────────────────────────────────────────────────────────────────
// Data (server-only — never shipped to client JS bundle)
// ─────────────────────────────────────────────────────────────────────────────

const PLANS = [
  {
    id: 'starter', name: 'Starter', icon: 'rocket' as IconName, monthly: 500,
    popular: false,
    features: [`${PUBLIC_QUESTION_FLOOR_TEXT}+ practice questions`,'1 hour / day','3-level hint system','Step-by-step solutions','5 AI tutor chats / day','Progress tracking'],
  },
  {
    id: 'advanced', name: 'Advanced', icon: 'streak' as IconName, monthly: 1500,
    popular: true,
    features: ['Everything in Starter','5 hours / day','Diagnostic quiz','Adaptive difficulty engine','Misconception feedback','25 AI tutor chats / day'],
  },
  {
    id: 'unlimited', name: 'Unlimited', icon: 'trophy' as IconName, monthly: 5000,
    popular: false,
    features: ['Everything in Advanced','Unlimited time / day','Mock test mode (all tests)','Full dashboard & analytics','Parent dashboard','Badges, streaks & XP'],
  },
];

// Never claim past papers, real or official IPM questions, or any link with the IPM
// organisers: the owner holds no rights to past papers (owner decision, 31 Dec 2026).
// Say "modelled on IPM exam patterns" instead.
// Every line here must be true of the app today: no user numbers, quotes or
// ratings (there are no users yet), no question count above what the Grade 4
// and 5 banks always serve (src/lib/seo/bankFacts.ts), and nothing that says the AI
// tutor cannot be wrong.
/** Shown wherever IPM is named prominently (the hero and the footer). */
const IPM_NOT_AFFILIATED = 'MathSpark is independent and not affiliated with the organisers of the IPM exam.';

const COMPARISON_ROWS = [
  ['Availability',            '2–3 hours a week, fixed schedule',      'Any time your child is ready'],
  ['Personalisation',         "One tutor's experience and instinct",   "Questions picked from your child's own recent answers, topic by topic"],
  ['Feedback speed',          'After the session or next class',        'Straight after every answer'],
  ['Question bank',           "Limited to tutor's preparation",        `Over ${PUBLIC_QUESTION_FLOOR_TEXT} questions for Grades 4–5`],
  ['Exam-style practice',     "Depends on the tutor's material",       'Timed mock tests modelled on IPM exam patterns'],
  ['Parent visibility',       'Ask the tutor',                          'A parent dashboard and a weekly email'],
  ['Cost',                    'Paid by the hour',                       'Free to start, and works alongside your tutor'],
];

const HOW_IT_WORKS = [
  { n: '01', title: 'Try a question, right now',
    body: 'Answer the question above. No sign up, no email — just see how it feels to learn with MathSpark.' },
  { n: '02', title: 'A quick start',
    body: 'Pick your grade and answer 5 quick questions. No timer. We find out what your child already knows and start from there.' },
  { n: '03', title: 'A short practice each day',
    body: "Ten questions at your child's level, with hints, step-by-step solutions, streaks and XP." },
  { n: '04', title: 'Mock tests, then improve',
    body: 'Timed tests modelled on IPM exam patterns, with results by topic so you can see what to practise next.' },
];

const DIFFERENT: Array<{ icon: IconName; tone: IconTone; title: string; body: string }> = [
  { icon: 'lightbulb', tone: 'hint', title: 'Practice that fits your child',
    body: "Questions are picked from your child's own recent answers: hard enough to grow, easy enough not to frustrate." },
  { icon: 'check', tone: 'success', title: 'Practice answers checked in advance',
    body: 'Every answer in graded practice is checked before a child sees it, and marking follows fixed rules, not AI. Sparky, our AI tutor, explains and coaches, and like any AI it can sometimes make mistakes.' },
  { icon: 'streak', tone: 'star', title: 'Kind, and a little like a game',
    body: 'Streaks, XP and gentle words keep practice short and regular. A miss gets a hint and one more go, never a telling-off.' },
];

const FEATURES: Array<{ icon: IconName; title: string; body: string }> = [
  { icon: 'paper', title: 'Timed mock tests',
    body: 'Practice tests modelled on IPM exam patterns, timed, with your results afterwards.' },
  { icon: 'target', title: 'Difficulty that moves with your child',
    body: 'A little easier after a few misses, a little harder after a run of right answers.' },
  { icon: 'chat', title: 'Sparky: AI Maths Tutor',
    body: 'Your child can ask Sparky about any maths question. Sparky explains, checks working (even a photo of it) and can walk through a full answer. Like any AI it can make mistakes, and chats never count towards marks.' },
  { icon: 'mail', title: 'Weekly Parent Email',
    body: 'Once a week: what moved up, what was practised and what helps next. The parent dashboard has the detail.' },
  { icon: 'search', title: 'Common-mistake notes',
    body: 'On many questions, a short note explains the slip that usually leads to a wrong choice.' },
  { icon: 'clock', title: 'Skill Drills',
    body: 'Short drills on one skill at a time, to build speed and accuracy for the exam.' },
];

// What a child actually does in one practice session, in order. Built from what
// the app does today (src/components/practice/: ten questions, the help ladder,
// "Explain it to me", Sparky, XP and streaks).
const SESSION_STEPS: Array<{ icon: IconName; tone: IconTone; title: string; body: string }> = [
  { icon: 'target', tone: 'action', title: 'Ten questions at their level',
    body: "Each one is picked from your child's recent answers in that topic." },
  { icon: 'hint', tone: 'hint', title: 'A miss gets a hint',
    body: 'A kind word, the first hint and one more go. Only the first answer counts.' },
  { icon: 'lightbulb', tone: 'sparky', title: 'Stuck? See the working',
    body: 'On many questions, "Explain it to me" shows the working step by step.' },
  { icon: 'chat', tone: 'action', title: 'Ask Sparky',
    body: 'The AI tutor explains in a different way when your child wants more help.' },
  { icon: 'streak', tone: 'star', title: 'Finish with a streak',
    body: 'XP and the day streak go up, ready for tomorrow.' },
];

// Each card describes a practice the app uses and what one study found about it. None of
// these studies tested MathSpark, so no card may claim a measured effect for the app, and
// no headline may say more than its study did (no "2x", no "doubles").
const RESEARCH: Array<{ icon: IconName; journal: string; year: string; title: string; body: string; authors: string }> = [
  { icon: 'book', journal: 'American Economic Review', year: '2019',
    title: "Practice pitched at each child's level",
    body: 'A randomised trial of 619 students in India found that an after-school programme built on adaptive maths software (Mindspark) raised maths scores by 0.37 standard deviations. The study tested that programme, not MathSpark.',
    authors: 'Muralidharan, Singh & Ganimian (2019).' },
  { icon: 'search', journal: 'Journal of Educational Psychology', year: '2020',
    title: 'Mixing different question types',
    body: "In a preregistered classroom trial with 787 students, practice that mixed different kinds of maths problems led to higher scores on a later test than practising one kind at a time. MathSpark's mock tests mix topics.",
    authors: 'Rohrer, Dedrick, Hartwig & Cheung (2020).' },
  { icon: 'badge', journal: 'Educational Psychology Review', year: '2020',
    title: 'Game elements and motivation',
    body: 'A meta-analysis of studies on game elements in learning found small to medium positive effects on learning (g = 0.49) and motivation (g = 0.36). Results varied between studies.',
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
  const seo = seoConfig();
  return (
    <div className="min-h-screen bg-paper text-ink overflow-x-clip">
      {/* WebSite and Organization for search engines: only with the public origin set. */}
      {seo.origin ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(siteJsonLd(seo.origin)) }} />
      ) : null}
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
              Try an IPM-style practice question<br />
              <Highlight wipe>right now.</Highlight>
            </h1>
            <p className="text-ink-muted text-body lap:text-question leading-relaxed mb-3 max-w-[34rem]">
              No sign up. No email. Just tap an answer and see how adaptive maths practice works.
            </p>
            <p className="text-ink text-label font-extrabold mb-8">For Grades 4–5 right now.</p>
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
            <p className="text-ink-muted text-caption mt-1">{IPM_NOT_AFFILIATED}</p>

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
              <p className="text-ink-muted text-caption mt-3">Takes a few minutes. No sign up needed. For Grades 4–5 right now.</p>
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
            <SectionHeading line="A good tutor is a gift. MathSpark is there between sessions, whenever your child is ready.">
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
                      Private Tutor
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
              <SectionHeading>Everything for IPM practice in one place</SectionHeading>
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

          {/* One practice session, step by step */}
          <div className="mt-20">
            <SectionFade>
              <SectionHeading line="What your child does in one short practice session.">
                A practice session, step by step
              </SectionHeading>
            </SectionFade>
            <ol className="grid gap-6 tab:grid-cols-2 lap:grid-cols-5">
              {SESSION_STEPS.map((s, i) => (
                <li key={s.title} className={i === SESSION_STEPS.length - 1 ? 'tab:col-span-2 lap:col-span-1' : undefined}>
                  <SectionFade delay={i * 80} className="h-full">
                    <Card pad="lg" pop={i === 0} className="h-full flex gap-4 lap:flex-col">
                      <IconTile name={s.icon} tone={s.tone} />
                      <div className="min-w-0">
                        <h3 className="text-ink font-extrabold text-body mb-1.5 leading-tight">
                          <span className="sr-only">Step {i + 1}: </span>{s.title}
                        </h3>
                        <p className="text-ink-muted text-label leading-relaxed">{s.body}</p>
                      </div>
                    </Card>
                  </SectionFade>
                </li>
              ))}
            </ol>
          </div>

          {/* Research */}
          <div id="research" className="mt-20 scroll-mt-20">
            <SectionFade>
              <div className="text-center mb-10 tab:mb-12">
                <p className="mb-3"><Stamp tone="action" tilt={false}>Peer-reviewed research</Stamp></p>
                <h2 className="font-display text-heading tab:text-display lap:text-stage text-ink leading-tight">
                  The research behind the approach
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
                See it for yourself in a few minutes.
              </h2>
              <p className="text-ink-muted text-body mb-6 max-w-[32rem] mx-auto tab:mx-0">
                Pick your grade, answer 5 questions, and see where to start. No sign up needed. For Grades 4–5 right now.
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
        <p className="text-white/80 text-caption mb-1">Maths practice and IPM exam prep for Grades 4–5.</p>
        <p className="text-white/80 text-caption mb-1">{IPM_NOT_AFFILIATED}</p>
        <p className="text-white/80 text-caption mb-5">
          Over {PUBLIC_QUESTION_FLOOR_TEXT} questions · Mock tests modelled on IPM exam patterns · Practice answers checked in advance · Sparky, an AI tutor
        </p>
        <div className="flex flex-wrap justify-center items-center gap-x-5 tab:gap-x-6 text-white/90 text-label font-bold mb-5 [&>a]:inline-flex [&>a]:items-center [&>a]:min-h-[48px]">
          {MONETIZATION_ENABLED && (
            <Link href="/pricing"     className="hover:text-white transition-colors">Pricing</Link>
          )}
          <Link href="/start"         className="hover:text-white transition-colors">Try it free</Link>
          <Link href="/student/login" className="hover:text-white transition-colors">Student sign in</Link>
          <Link href="/auth/login"    className="hover:text-white transition-colors">Parent sign in</Link>
          {/* Privacy and Terms are left out until approved documents exist (a launch
              blocker, docs/mathspark-discovery-progress.md): never a link to "#". */}
          {SUPPORT_EMAIL && (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white transition-colors">Contact</a>
          )}
        </div>
        <p className="text-white/80 text-caption">© 2026 MathSpark.</p>
      </footer>

    </div>
  );
}
