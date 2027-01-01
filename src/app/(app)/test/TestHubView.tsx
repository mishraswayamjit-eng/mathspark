import { useRef, type ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card, { cardClass } from '@/components/ui/Card';
import Icon, { type IconName } from '@/components/ui/Icon';
import ListRow from '@/components/ui/ListRow';
import Stamp from '@/components/ui/Stamp';
import { WidePage } from '@/components/ui/PageColumn';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { PlaceEmblem } from '@/components/places/PlaceScene';

// The Tests screen, drawn (every look; tests are calm: no scenes). The page (test/page.tsx) loads the
// grade, the past papers and any open test, and starts or ends tests; this
// file lays them out. The developer story (/dev/tests-story) renders it too.
//
//   Phone: one column: the open test (if any), quick test, full mock, past papers.
//   Tablet: quick test and full mock side by side, past papers across under them.
//   Laptop: the three in a row.
// With the PAST_PAPERS_ENABLED switch off (src/lib/pastPapers.ts) the past papers section is
// not drawn and a past-paper test is never called one; the other two cards sit side by side.

export interface OpenTest {
  testId: string;
  type: string;
  totalQuestions: number;
  answered: number;
}

export interface PastPaper {
  year: number;
  /** Questions of this paper held in the bank. */
  questions: number;
  /** Questions on the real paper. */
  fullSize: number;
  minutes: number;
}

export interface StartBody {
  type: 'quick' | 'ipm' | 'pyq';
  year?: number;
}

export type Busy = 'quick' | 'ipm' | number | null;

export function testLabel(type: string, pastPapersOn: boolean = true): string {
  if (type === 'quick') return 'quick test';
  if (type === 'ipm') return 'full mock';
  if (type === 'pyq') return pastPapersOn ? 'past paper' : 'test';
  if (type === 'timed') return 'timed set';
  return 'test';
}

/** What the full mock promises, said only as strongly as it is true for the grade. */
function mockPromise(grade: number): string {
  if (grade === 5) return 'Built like the real paper: two questions from every chapter.';
  if (grade === 4) return 'Topics balanced the way the real papers balance them.';
  return 'Covers every topic of your grade.';
}

/**
 * The top of a test card: its drawn icon on a tile, the name and the size.
 * `summit`: the card stands for the IPM papers, so where the look draws places
 * (tokens tests-summit / tests-summit-tile) the IPM Summit emblem takes the tile's
 * place; elsewhere the tile shows as usual.
 */
function KindHeading({ icon, title, size, summit = false, children }: { icon: IconName; title: string; size?: string; summit?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span
        className={`w-14 h-14 rounded-tile border-outline border-line-strong bg-soft place-items-center shrink-0 text-ink ${summit ? '[display:var(--tests-summit-tile)]' : 'grid'}`}
        aria-hidden="true"
      >
        <Icon name={icon} size={32} tone="action" />
      </span>
      {summit ? (
        <span className="shrink-0 [display:var(--tests-summit)]">
          <PlaceEmblem family="tests" size={56} />
        </span>
      ) : null}
      <div className="flex-1 min-w-0">
        <h2 className="font-display text-title text-ink">{title}</h2>
        {size ? <p className="text-ink-muted text-label font-bold">{size}</p> : null}
        <p className="text-ink-muted text-label font-semibold mt-1">{children}</p>
      </div>
    </div>
  );
}

export interface TestHubViewProps {
  grade: number;
  /** The PAST_PAPERS_ENABLED switch (default on): off hides the past papers section. */
  pastPapersOn?: boolean;
  /** null while loading. */
  pastPapers: PastPaper[] | null;
  openTest: OpenTest | null;
  pendingStart: StartBody | null;
  busy: Busy;
  ending: boolean;
  error: string;
  onStart: (body: StartBody) => void;
  onCarryOn: (testId: string) => void;
  onEndOpenTest: () => void;
  onEndAndStartPending: () => void;
  onCancelPending: () => void;
}

export default function TestHubView({
  grade, pastPapersOn = true, pastPapers, openTest, pendingStart, busy, ending, error,
  onStart, onCarryOn, onEndOpenTest, onEndAndStartPending, onCancelPending,
}: TestHubViewProps) {
  const somePaperIsShort = !!pastPapers && pastPapers.some((p) => p.questions < p.fullSize);

  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Tests" subtitle="Timed · No hints · Your score at the end" backHref="/practice" backLabel="Back" />

      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        <div className="max-w-[1240px] grid gap-6">

          {/* ── A test still open: carry on with it, or end it ── */}
          {openTest && (
            <Card pop as="section" aria-label="Your open test" className="grid gap-4 tab:grid-cols-[minmax(0,1fr)_auto] tab:items-center tab:max-w-[760px]">
              <div className="flex items-start gap-3">
                <span className="w-14 h-14 rounded-tile border-outline border-line-strong bg-hint grid place-items-center shrink-0 text-ink" aria-hidden="true">
                  <Icon name="clock" size={32} tone="star" />
                </span>
                <div className="min-w-0">
                  <Stamp tone="star" icon="flag">In progress</Stamp>
                  <p className="text-ink text-body font-extrabold mt-1.5">You have a {testLabel(openTest.type, pastPapersOn)} open</p>
                  <p className="text-ink-muted text-label font-bold mt-0.5">
                    {`${openTest.answered} of ${openTest.totalQuestions} answered · the clock is still running`}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 whitespace-nowrap" iconEnd="arrow-right" onClick={() => onCarryOn(openTest.testId)} disabled={ending}>
                  Carry on
                </Button>
                <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={onEndOpenTest} disabled={ending}>
                  {ending ? 'Ending…' : 'End it'}
                </Button>
              </div>
            </Card>
          )}

          {error && (
            <p role="alert" className="rounded-tile border-2 border-dashed border-hint-ink/50 bg-hint px-4 py-2.5 text-label font-bold text-hint-ink text-center tab:max-w-[760px]">
              {error}
            </p>
          )}

          <div className={`grid gap-6 tab:grid-cols-2 tab:items-start ${pastPapersOn ? 'lap:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)]' : ''}`}>
            {/* ── 1. Quick test ── */}
            <Card as="section" pad="lg" className="grid gap-4">
              <KindHeading icon="clock" title="Quick test" size="15 questions · 20 minutes">
                One question each from 15 different topics.
              </KindHeading>
              {/* The one main button, unless a test is already open (then "Carry on" is). */}
              <Button variant={openTest ? 'secondary' : 'primary'} full loading={busy === 'quick'} onClick={() => onStart({ type: 'quick' })}>
                Start quick test
              </Button>
            </Card>

            {/* ── 2. Full mock ── */}
            <Card as="section" pad="lg" className="grid gap-4">
              <KindHeading icon="target" title="Full mock" size="40 questions · 60 minutes">
                {mockPromise(grade)}
              </KindHeading>
              <Button variant="secondary" full loading={busy === 'ipm'} onClick={() => onStart({ type: 'ipm' })}>
                Start full mock
              </Button>
            </Card>

            {/* ── 3. Past papers (only while PAST_PAPERS_ENABLED is on) ── */}
            {pastPapersOn && (
              <Card as="section" pad="lg" className="grid gap-4 tab:col-span-2 lap:col-span-1">
                <KindHeading icon="paper" title="Past papers" summit>
                  {`The real questions from the actual IPM papers for Grade ${grade}, in the paper's own order.`}
                </KindHeading>

                {pastPapers === null ? (
                  <div className="grid grid-cols-1 min-[400px]:grid-cols-2 tab:grid-cols-3 lap:grid-cols-1 gap-3" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-[76px] rounded-card bg-soft border-2 border-line motion-safe:animate-pulse" />
                    ))}
                  </div>
                ) : pastPapers.length === 0 ? (
                  <p className="rounded-tile border-2 border-dashed border-line px-4 py-3 text-ink-muted text-label font-bold">
                    {`We don't have past papers for Grade ${grade} yet.`}
                  </p>
                ) : (
                  <>
                    <ul className="grid grid-cols-1 min-[400px]:grid-cols-2 tab:grid-cols-3 lap:grid-cols-1 gap-3">
                      {pastPapers.map((p) => (
                        <li key={p.year} className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onStart({ type: 'pyq', year: p.year })}
                            disabled={busy !== null}
                            className="w-full min-h-[76px] text-left flex items-center gap-3 rounded-card border-2 border-line-strong bg-card px-3.5 py-3 ui-edge ui-press transition-[transform,box-shadow,background-color] duration-150 hover:bg-action-soft disabled:bg-soft disabled:border-line disabled:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0"
                          >
                            <span className="w-10 h-10 rounded-note border-outline border-line bg-soft grid place-items-center shrink-0 text-ink" aria-hidden="true">
                              <Icon name="paper" size={24} tone="action" />
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block text-ink text-body font-extrabold">{`IPM ${p.year}`}</span>
                              <span className="block text-ink-muted text-caption font-bold">
                                {p.questions < p.fullSize
                                  ? `${p.questions} of ${p.fullSize} questions · ${p.minutes} min`
                                  : `${p.questions} questions · ${p.minutes} min`}
                              </span>
                            </span>
                            {busy === p.year ? (
                              <span className="inline-block w-5 h-5 border-2 border-line border-t-action rounded-full animate-spin shrink-0" aria-hidden="true" />
                            ) : (
                              <Icon name="arrow-right" size={20} className="text-action shrink-0 [--icon-fill:transparent]" />
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                    {somePaperIsShort && (
                      <p className="text-ink-muted text-caption font-bold">
                        Questions that need a picture are left out for now, so some papers are a little shorter than the real one.
                      </p>
                    )}
                  </>
                )}
              </Card>
            )}
          </div>

          {/* Past results */}
          <div className="tab:max-w-[480px]">
            <ListRow href="/test/history" icon="calendar" title="See my past results" />
          </div>
        </div>
      </div>

      {/* ── Starting a test while another is open ── */}
      {pendingStart && openTest && (
        <OpenTestDialog
          openTest={openTest}
          pastPapersOn={pastPapersOn}
          onCarryOn={onCarryOn}
          onEndAndStartPending={onEndAndStartPending}
          onCancelPending={onCancelPending}
        />
      )}
    </WidePage>
  );
}

/** Starting a test while another is open: carry on, end it, or cancel (Escape). */
function OpenTestDialog({
  openTest,
  pastPapersOn,
  onCarryOn,
  onEndAndStartPending,
  onCancelPending,
}: {
  openTest: OpenTest;
  pastPapersOn: boolean;
  onCarryOn: (testId: string) => void;
  onEndAndStartPending: () => void;
  onCancelPending: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onCancelPending);
  return (
    <div className="fixed inset-0 z-[90] bg-ink/60 flex items-center justify-center px-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="open-test-title"
        className={cardClass({ pad: 'lg', pop: true, className: 'w-full max-w-sm space-y-4 focus:outline-none animate-card-pop' })}
      >
        <h3 id="open-test-title" className="font-display text-heading text-ink text-center">You already have a test open</h3>
        <p className="text-ink-muted text-label text-center">
          {`Your ${testLabel(openTest.type, pastPapersOn)} has ${openTest.answered} of ${openTest.totalQuestions} answered. Carry on with it, or end it (no score) and start the new one.`}
        </p>
        <Button full onClick={() => onCarryOn(openTest.testId)}>
          Carry on with it
        </Button>
        <Button variant="secondary" full onClick={onEndAndStartPending}>
          End it and start the new one
        </Button>
        <Button variant="quiet" full onClick={onCancelPending} className="text-ink-muted">
          Cancel
        </Button>
      </div>
    </div>
  );
}
