import { useRef } from 'react';
import KatexRenderer from '@/components/KatexRenderer';
import QuestionDiagram from '@/components/diagrams/QuestionDiagram';
import FigureView from '@/components/figures/FigureView';
import WorkPane from '@/components/figures/WorkPane';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import { WidePage } from '@/components/ui/PageColumn';
import { cardClass } from '@/components/ui/Card';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';
import { PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import { optionLayout, bigOptionsGridCls } from '@/components/practice/optionLayout';
import { tidyQuestionText, questionTextSize, type QuestionTextSize } from '@/lib/questionDisplay';
import type { MockTestResponse, AnswerKey } from '@/types';

// The running mock test, drawn (every look; the calm variant). Layout and looks only: every
// piece of state and every handler comes from the page (test/[testId]/page.tsx),
// which keeps the timer, the save queue, grading and the guards. The developer
// story (/dev/tests-story) renders this same component with sample data.
//
//   Phone: the ink header (timer and answered count), the question card, then
//     the question grid; Previous, the counter and Next in an ActionBar fixed
//     at the bottom.
//   Tablet upright: the header pinned on the paper; the question card, the
//     actions inline under it, then the question grid and the working pad side
//     by side.
//   From 1180px: the question grid and the pad in a column beside the stage,
//     staying in view.
//
// A test is calm: no hints, no Sparky, no board coach, no tilt or doodles.

export function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * The kind of test, for the header (the words the Tests screen uses). With the
 * PAST_PAPERS_ENABLED switch off a past-paper test is just "Test".
 */
export function testTitle(type: string, pastPapersOn: boolean = true): string {
  if (type === 'quick') return 'Quick test';
  if (type === 'ipm') return 'Full mock';
  if (type === 'pyq') return pastPapersOn ? 'Past paper' : 'Test';
  if (type === 'timed') return 'Timed set';
  return 'Test';
}

/** Returns true if a string contains LaTeX markup (backslash commands), as QuestionCard decides. */
function hasLatex(text: string): boolean {
  return text.includes('\\');
}

/** The practice stage's question sizes (QuestionCard, `stage`): a one-liner large, a long problem smaller. */
const STAGE_TEXT_CLS: Record<QuestionTextSize, string> = {
  short: 'text-heading leading-[1.35] tab:text-display lap:text-stage',
  medium: 'text-question leading-normal tab:text-heading lap:text-display',
  long: 'text-body leading-[1.6] tab:text-question lap:text-heading',
};

const LEVEL_DOTS = [1, 2, 3];

function difficultyLevel(d: string): number {
  if (d === 'Easy') return 1;
  if (d === 'Hard') return 3;
  return 2;
}

// ── The question grid (navigator) ─────────────────────────────────────────────

type SquareState = 'answered' | 'flagged' | 'unanswered';

function squareState(r: MockTestResponse): SquareState {
  return r.flagged ? 'flagged' : r.selectedAnswer ? 'answered' : 'unanswered';
}

const SQUARE_CLS: Record<SquareState, string> = {
  answered: 'bg-action text-card border-action',
  flagged: 'bg-hint text-hint-ink border-hint-ink',
  unanswered: 'bg-card text-ink-muted border-line border-dashed',
};

/**
 * A ring round the question on screen (a box shadow, so the focus outline stays free):
 * the shadow token test-current (an ink ring, or the gold "you are here" ring).
 */
const CURRENT_RING = '[box-shadow:var(--shadow-test-current)]';

/** One numbered square per question. Tapping one goes to that question. */
function NavigatorGrid({
  responses,
  current,
  onJump,
}: {
  responses: MockTestResponse[];
  current: number;
  onJump: (n: number) => void;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-2.5">
      {responses.map((r) => {
        const n = r.questionNumber;
        const state = squareState(r);
        const isCurrent = n === current;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onJump(n)}
            aria-label={`Question ${n}, ${state}`}
            aria-current={isCurrent ? 'true' : undefined}
            className={`relative h-12 min-w-[48px] rounded-tile border-2 flex items-center justify-center text-label font-extrabold tabular-nums transition-colors ${
              SQUARE_CLS[state]
            } ${isCurrent ? CURRENT_RING : ''}`}
          >
            {n}
            {state === 'flagged' && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-card border-2 border-hint-ink grid place-items-center">
                <Icon name="flag" size={12} tone="hint" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  const swatch = 'w-4 h-4 rounded-[5px] border-2 inline-block shrink-0';
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption font-bold text-ink" aria-label="What the colours mean">
      <li className="flex items-center gap-1.5"><span className={`${swatch} ${SQUARE_CLS.answered}`} aria-hidden="true" /> Answered</li>
      <li className="flex items-center gap-1.5"><span className={`${swatch} ${SQUARE_CLS.flagged}`} aria-hidden="true" /> Flagged</li>
      <li className="flex items-center gap-1.5"><span className={`${swatch} ${SQUARE_CLS.unanswered}`} aria-hidden="true" /> Unanswered</li>
    </ul>
  );
}

function Counts({ responses }: { responses: MockTestResponse[] }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-caption font-bold text-ink-muted">
      <span>Answered: {responses.filter((r) => r.selectedAnswer).length}/{responses.length}</span>
      <span>Flagged: {responses.filter((r) => r.flagged).length}</span>
      <span>Unanswered: {responses.filter((r) => !r.selectedAnswer).length}</span>
    </div>
  );
}

/** The navigator as a sheet (phone) or a dialog (from `tab`), opened from the counter button. */
function NavigatorDialog({
  responses,
  current,
  onJump,
  onClose,
}: {
  responses: MockTestResponse[];
  current: number;
  onJump: (n: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    // Tapping outside the sheet closes it; so do the close button and the Escape key.
    <div className="fixed inset-0 z-[80] bg-ink/60 flex items-end tab:items-center tab:justify-center tab:p-6" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="navigator-title"
        className="w-full max-w-[560px] mx-auto bg-card rounded-t-card tab:rounded-card border-outline border-line-strong p-4 pb-8 tab:p-5 max-h-[70vh] overflow-y-auto grid gap-4 focus:outline-none animate-slide-up tab:animate-card-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id="navigator-title" className="font-display text-title text-ink">Question navigator</h3>
          <IconButton label="Close the question navigator" icon="close" onClick={onClose} />
        </div>
        <Legend />
        <NavigatorGrid responses={responses} current={current} onJump={(n) => { onJump(n); onClose(); }} />
        <div className="pt-3 border-t-2 border-line">
          <Counts responses={responses} />
        </div>
      </div>
    </div>
  );
}

// ── Dialogs ───────────────────────────────────────────────────────────────────

function SubmitDialog({
  responses,
  onCancel,
  onConfirm,
  submitting,
}: {
  responses: MockTestResponse[];
  onCancel: () => void;
  onConfirm: () => void;
  submitting: boolean;
}) {
  const answered = responses.filter((r) => r.selectedAnswer).length;
  const flagged = responses.filter((r) => r.flagged).length;
  const unanswered = responses.length - answered;
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onCancel);

  return (
    <div className="fixed inset-0 z-[90] bg-ink/60 flex items-center justify-center px-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-title"
        className={cardClass({ pad: 'lg', pop: true, className: 'w-full max-w-sm space-y-4 focus:outline-none animate-card-pop' })}
      >
        <h3 id="submit-title" className="font-display text-heading text-ink text-center">Ready to submit?</h3>
        <p className="text-label text-ink-muted text-center -mt-2">Your answers will be graded after submission.</p>

        <div className="bg-soft border-outline border-line rounded-control p-4 space-y-2">
          <div className="flex justify-between text-label font-bold">
            <span className="text-ink-muted">Questions attempted</span>
            <span className="text-action font-extrabold">{answered}/{responses.length}</span>
          </div>
          <div className="flex justify-between text-label font-bold">
            <span className="text-ink-muted">Flagged for review</span>
            <span className="text-hint-ink font-extrabold">{flagged}</span>
          </div>
          <div className="flex justify-between text-label font-bold">
            <span className="text-ink-muted">Unanswered</span>
            <span className="text-ink font-extrabold">{unanswered}</span>
          </div>
        </div>

        {unanswered > 0 && (
          <p className="flex items-center justify-center gap-2 rounded-tile bg-hint border-2 border-dashed border-hint-ink/50 px-3 py-2 text-label font-bold text-hint-ink text-center">
            <Icon name="flag" size={20} tone="hint" />
            You have {unanswered} unanswered question{unanswered !== 1 ? 's' : ''}.
          </p>
        )}

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
          <Button className="flex-1 !px-2" icon="check" onClick={onConfirm} loading={submitting}>
            Submit test
          </Button>
        </div>
      </div>
    </div>
  );
}

function QuitDialog({
  ending,
  endError,
  onKeepGoing,
  onLeave,
  onEnd,
}: {
  ending: boolean;
  endError: string;
  onKeepGoing: () => void;
  onLeave: () => void;
  onEnd: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Escape is "Keep going", except while the test is being ended.
  useDialogFocus(ref, () => {
    if (!ending) onKeepGoing();
  });
  return (
    <div className="fixed inset-0 z-[90] bg-ink/60 flex items-center justify-center px-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quit-title"
        className={cardClass({ pad: 'lg', pop: true, className: 'w-full max-w-sm space-y-4 focus:outline-none animate-card-pop' })}
      >
        <h3 id="quit-title" className="font-display text-heading text-ink text-center">Leave the test?</h3>
        <p className="text-ink-muted text-label text-center">
          You can come back and finish it later (the clock keeps running), or end it now.
        </p>
        <div className="flex gap-3">
          <Button className="flex-1 !px-2" onClick={onKeepGoing}>
            Keep going
          </Button>
          <Button variant="secondary" className="flex-1 !px-2" onClick={onLeave} disabled={ending}>
            Leave for now
          </Button>
        </div>
        <Button variant="quiet" full onClick={onEnd} disabled={ending} className="text-ink-muted">
          {ending ? 'Ending…' : 'End this test (no score)'}
        </Button>
        {endError && <p role="alert" className="text-ink-muted text-label text-center">{endError}</p>}
      </div>
    </div>
  );
}

// ── The screen ────────────────────────────────────────────────────────────────

export interface TestSessionViewProps {
  /** The test's kind (`quick`, `ipm`, `pyq`, `timed`), for the header. */
  type: string;
  responses: MockTestResponse[];
  totalQuestions: number;
  currentNum: number;
  /** Milliseconds left, or null before the clock has started. */
  remaining: number | null;
  isOffline: boolean;
  submitError: string;
  submitting: boolean;
  ending: boolean;
  endError: string;
  showNavigator: boolean;
  showSubmitModal: boolean;
  showQuitModal: boolean;
  onExit: () => void;
  onSelect: (questionNumber: number, answer: AnswerKey) => void;
  onToggleFlag: (questionNumber: number) => void;
  onNavigate: (questionNumber: number) => void;
  onOpenNavigator: () => void;
  onCloseNavigator: () => void;
  onOpenSubmit: () => void;
  onCancelSubmit: () => void;
  /** Submits the test (also the "Try again" after a failed submit). */
  onSubmit: () => void;
  onKeepGoing: () => void;
  onLeave: () => void;
  onEndTest: () => void;
}

export default function TestSessionView(props: TestSessionViewProps) {
  const {
    type, responses, totalQuestions: totalQ, currentNum, remaining, isOffline, submitError, submitting,
    ending, endError, showNavigator, showSubmitModal, showQuitModal,
  } = props;
  const pastPapersOn = usePastPapersEnabled();

  const currentResponse = responses.find((r) => r.questionNumber === currentNum);
  const currentQuestion = currentResponse?.question;
  if (!currentResponse || !currentQuestion) return null;

  const answered = responses.filter((r) => r.selectedAnswer).length;

  // Timer: a yellow chip for the last 10 minutes, pulsing in the last minute.
  const timerColor = remaining !== null && remaining <= 600_000
    ? 'text-hint-ink bg-hint rounded-full px-2 py-0.5'
    : 'text-white';
  const timerPulse = remaining !== null && remaining <= 60_000 ? 'animate-pulse' : '';

  const options: Array<{ key: AnswerKey; text: string }> = [
    { key: 'A', text: currentQuestion.option1 },
    { key: 'B', text: currentQuestion.option2 },
    { key: 'C', text: currentQuestion.option3 },
    { key: 'D', text: currentQuestion.option4 },
  ];
  // Short options (numbers, one or two words) are set large, two to a row; big ones
  // too long for half a phone stack in one column there (see optionLayout).
  const layout = optionLayout(options.map((o) => o.text));
  const bigOptions = layout !== 'list';

  // The figure the question needs (givens only; the server sends nothing else during a test).
  const figure = currentQuestion.visual && currentQuestion.visual.figure ? currentQuestion.visual.figure : null;
  // Display only: the stored text is what was asked and graded.
  const rawText = currentQuestion.questionText || '';
  const shownText = tidyQuestionText(rawText);
  const textCls = STAGE_TEXT_CLS[questionTextSize(shownText)];
  const level = difficultyLevel(currentQuestion.difficulty);

  function optionCls(selected: boolean): string {
    const size = bigOptions
      ? 'min-h-[72px] tab:min-h-[92px] lap:min-h-[104px] px-3 py-2.5 tab:px-4'
      : 'min-h-[56px] px-3.5 py-3';
    const base =
      `relative w-full text-left rounded-card border-2 flex items-center gap-3 ${size} ` +
      'transition-[transform,box-shadow,background-color,border-color] duration-150';
    return selected
      ? `${base} bg-action-soft border-action text-ink ui-edge [--btn-edge:var(--color-edge-chosen)]`
      : `${base} bg-card border-line-strong text-ink ui-edge ui-press hover:bg-action-soft`;
  }

  const stage = (
    <div className="ui-card ui-card-pop p-4 tab:p-7 lap:px-10 lap:py-8 grid gap-4 tab:gap-5 lap:gap-6">
      {/* Which question, how hard, and the flag */}
      <div className="flex items-center gap-2">
        <div className="flex flex-1 min-w-0 flex-wrap items-center gap-2">
          <span className="ui-chip">Q{currentNum}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-2.5 py-1 text-caption font-extrabold text-ink">
            <span className="flex items-center gap-0.5" aria-hidden="true">
              {LEVEL_DOTS.map((n) => (
                <span key={n} className={`w-1.5 h-1.5 rounded-full ${n <= level ? 'bg-ink' : 'bg-line'}`} />
              ))}
            </span>
            {currentQuestion.difficulty}
          </span>
        </div>
        <button
          type="button"
          onClick={() => props.onToggleFlag(currentNum)}
          aria-pressed={currentResponse.flagged}
          className={`shrink-0 min-h-[48px] inline-flex items-center gap-1.5 px-4 rounded-full border-2 text-label font-extrabold transition-colors ${
            currentResponse.flagged
              ? 'bg-hint border-hint-ink text-hint-ink'
              : 'bg-card border-line text-ink-muted hover:border-line-strong hover:text-ink'
          }`}
        >
          <Icon name="flag" size={20} tone={currentResponse.flagged ? 'hint' : 'none'} />
          {currentResponse.flagged ? 'Flagged' : 'Flag'}
        </button>
      </div>

      {/* The question */}
      <div className="grid gap-3">
        <div className={`font-bold text-ink [overflow-wrap:anywhere] ${textCls}`}>
          {hasLatex(rawText) ? <KatexRenderer latex={rawText} displayMode={false} /> : shownText}
        </div>
        {currentQuestion.questionLatex && (
          <div className="overflow-x-auto p-3 bg-soft rounded-note border-l-[6px] border-action">
            <KatexRenderer latex={currentQuestion.questionLatex} displayMode className="block" />
          </div>
        )}
        {/* The older diagram set is used only where the question has no figure of its own. */}
        {!figure && <QuestionDiagram questionId={currentQuestion.id} />}
      </div>

      {/* The question's figure, below 1180px (from 1180 it is in the working pad beside the stage). */}
      {figure && (
        <div className="min-[1180px]:hidden bg-card border-2 border-line rounded-card p-3">
          <FigureView spec={figure} />
        </div>
      )}

      {/* The answers. Tapping the chosen one again clears it. */}
      <div className={`grid pt-1 ${bigOptions ? bigOptionsGridCls(layout) : 'gap-3'}`}>
        {options.map(({ key, text }) => {
          const isSelected = currentResponse.selectedAnswer === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => props.onSelect(currentNum, key)}
              aria-pressed={isSelected}
              className={optionCls(isSelected)}
            >
              <span
                className={`w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-label font-extrabold font-sans transition-colors ${
                  isSelected ? 'bg-action text-card' : 'bg-soft text-ink'
                }`}
              >
                {key}
              </span>
              <span
                className={
                  bigOptions
                    ? 'flex-1 min-w-0 text-center pr-0 min-[400px]:pr-9 font-display font-semibold leading-tight text-heading tab:text-display lap:text-stage break-words'
                    : `flex-1 min-w-0 text-left font-bold leading-snug [overflow-wrap:anywhere] ${
                        hasLatex(text) ? 'text-question tab:text-heading lap:text-display' : 'text-body tab:text-question'
                      }`
                }
              >
                {hasLatex(text) ? <KatexRenderer latex={text} displayMode={false} /> : text}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const footer = (
    <ActionBar aria-label="Test actions">
      <Button
        variant="secondary"
        icon="chevron-left"
        className="flex-none w-14 !px-0"
        onClick={() => props.onNavigate(currentNum - 1)}
        disabled={currentNum === 1}
        aria-label="Previous question"
      >
        {null}
      </Button>

      <Button variant="secondary" className="flex-1 min-w-0 !px-2 !text-label" onClick={props.onOpenNavigator}>
        <span className="truncate">Q{currentNum}/{totalQ}<span className="max-[379px]:sr-only"> · {answered} answered</span></span>
      </Button>

      {currentNum === totalQ ? (
        <Button icon="check" onClick={props.onOpenSubmit}>
          Submit
        </Button>
      ) : (
        <Button iconEnd="arrow-right" onClick={() => props.onNavigate(currentNum + 1)}>
          Next
        </Button>
      )}
    </ActionBar>
  );

  const side = (
    <div className="grid gap-4 content-start tab:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] tab:items-start min-[1180px]:grid-cols-1 min-[1180px]:sticky min-[1180px]:top-[104px] min-[1180px]:max-h-[calc(100vh-120px)] min-[1180px]:overflow-y-auto">
      {/* Every question at a glance: tap one to go to it */}
      <section aria-labelledby="test-grid-title" className="bg-card border-2 border-line-strong rounded-card p-4 grid gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="test-grid-title" className="font-display text-title text-ink">Questions</h2>
          <p className="text-label font-extrabold text-ink tabular-nums">{answered} of {totalQ} answered</p>
        </div>
        <div className="ui-meter h-3" aria-hidden="true">
          <div className="h-full bg-action transition-[width] duration-500" style={{ width: `${(answered / totalQ) * 100}%` }} />
        </div>
        <NavigatorGrid responses={responses} current={currentNum} onJump={props.onNavigate} />
        <Legend />
        <Counts responses={responses} />
      </section>

      {/* The figure and a pencil pad (from `tab`). A test never shows hints or steps. */}
      <aside aria-label="Working pane" className="hidden tab:block bg-card border-2 border-line rounded-card p-4">
        <WorkPane key={currentQuestion.id} question={currentQuestion} stage="answering" mode="test" />
      </aside>
    </div>
  );

  return (
    // A running test has no navigation at any width (the shell hides it); the
    // page leaves the shell's 560px column (WidePage) for the stage.
    <WidePage className="min-h-screen bg-paper">
      {/* ── Top: leave, the kind of test, how many are answered, the clock ── */}
      <PageHeader
        title={testTitle(type, pastPapersOn)}
        onBack={props.onExit}
        backLabel="Exit test"
        column="max-w-[1320px]"
        right={
          <div className="flex items-center gap-3 shrink-0">
            {/* A count of answers given, not a score */}
            <span className="inline-flex items-center gap-1 text-caption font-bold text-white/70">
              <Icon name="edit" size={16} tone="none" />
              <span className="sr-only">Answered </span>
              {answered}/{totalQ}
            </span>
            {remaining !== null && (
              <span role="timer" className={`inline-flex items-center gap-1 text-label font-extrabold tabular-nums ${timerColor} ${timerPulse}`}>
                <Icon name="clock" size={18} tone="none" />
                <span className="sr-only">Time left </span>
                {formatTime(remaining)}
              </span>
            )}
          </div>
        }
      />

      {/* How much of the test is answered (phone; from `tab` it is in the question grid) */}
      <div className="h-2 bg-soft border-b-2 border-line tab:hidden" aria-hidden="true">
        <div className="h-full bg-action transition-[width] duration-500" style={{ width: `${(answered / totalQ) * 100}%` }} />
      </div>

      <div className="px-4 pt-4 pb-6 tab:px-8 tab:pt-6 tab:pb-10 lap:px-12">
        {/* Offline note */}
        {isOffline && (
          <div role="status" className="mx-auto max-w-[1320px] mb-4 flex items-center justify-center gap-2 rounded-tile border-2 border-dashed border-hint-ink/50 bg-hint px-4 py-2 text-label font-bold text-hint-ink text-center">
            <Icon name="clock" size={20} tone="hint" />
            No internet — answers queued, will sync on reconnect
          </div>
        )}

        {/* Submit trouble */}
        {submitError && (
          <div role="alert" className="mx-auto max-w-[1320px] mb-4 flex flex-wrap items-center justify-center gap-3 rounded-tile border-2 border-hint-ink/50 bg-hint px-4 py-2 text-label font-bold text-hint-ink">
            <span className="min-w-0">{submitError}</span>
            <Button variant="secondary" className="flex-shrink-0" onClick={props.onSubmit} disabled={submitting}>
              Try again
            </Button>
          </div>
        )}

        <Stage className={PRACTICE_STAGE_CLS} stage={stage} footer={footer} side={side} />
      </div>

      {showNavigator && (
        <NavigatorDialog
          responses={responses}
          current={currentNum}
          onJump={props.onNavigate}
          onClose={props.onCloseNavigator}
        />
      )}

      {showSubmitModal && (
        <SubmitDialog
          responses={responses}
          onCancel={props.onCancelSubmit}
          onConfirm={props.onSubmit}
          submitting={submitting}
        />
      )}

      {showQuitModal && (
        <QuitDialog
          ending={ending}
          endError={endError}
          onKeepGoing={props.onKeepGoing}
          onLeave={props.onLeave}
          onEnd={props.onEndTest}
        />
      )}

      {/* Grading */}
      {submitting && (
        <div role="status" className="fixed inset-0 z-[100] bg-card/90 flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="w-12 h-12 border-4 border-line border-t-action rounded-full animate-spin mx-auto" aria-hidden="true" />
            <p className="text-body font-extrabold text-ink">Grading your test…</p>
          </div>
        </div>
      )}
    </WidePage>
  );
}
