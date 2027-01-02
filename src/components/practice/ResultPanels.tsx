'use client';

import { useEffect, useState, type ReactNode } from 'react';
import KatexRenderer from '@/components/KatexRenderer';
import StepByStep from '@/components/StepByStep';
import HintSystem from '@/components/HintSystem';
import Sparky from '@/components/Sparky';
import AiExplainInline from '@/components/AiExplainInline';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';
import type { ButtonVariant } from '@/components/ui/Button';
import { optionNote } from '@/lib/kindNote';
import { shownSteps } from '@/lib/drillHelp';
import NoSolutionNote from './NoSolutionNote';
import type { Question, AnswerKey } from '@/types';
import type { ButtonRank, ResultView } from './helpLadder';

// What the child sees once a question is answered. The rules (what shows at
// which stage) live in helpLadder.ts; these parts only draw them.
//
//   RetryNudge    first miss: a kind line, the first hint, "Show me". The
//                 answer is not shown and the options stay open for one more go.
//   ResultPanel   the answer, then the worked steps, and everything else
//                 under "More help".
//   ResultActions the moving-on buttons (Next, and the lesson on a phone). The
//                 screen puts them in its ActionBar, so they stay in reach.
//
// Notebook look (practice.html): a right answer sits on the success wash, "not
// quite" on the soft retry wash with kind words, help on the yellow note.
// Adventure (session.html): the same washes with no outline, the lines in ink,
// white cards inside with a soft shadow (border-outline, shadow-card and the
// --practice-line-* tokens; nothing here names a look).

/** The lesson button's words. One name everywhere on this screen. */
export const LESSON_LABEL = 'See it move';

function hasLatex(text: string): boolean {
  return text.includes('\\');
}

function MathText({ text }: { text: string }) {
  if (hasLatex(text)) return <KatexRenderer latex={text} displayMode={false} />;
  return <>{text}</>;
}

function variantOf(rank: ButtonRank): ButtonVariant {
  if (rank === 'good') return 'good';
  if (rank === 'primary') return 'primary';
  return 'secondary';
}

/** One hint, as a note. Used before answering and with the second go. */
export function HintNote({ text }: { text: string }) {
  return (
    <p
      role="note"
      className="ui-hint relative pl-[52px] text-body font-bold leading-relaxed [overflow-wrap:anywhere]"
    >
      <Icon name="hint" size={30} tone="hint" className="absolute left-3 top-3 text-hint-ink" />
      <span className="sr-only">Hint: </span>
      <MathText text={text} />
    </p>
  );
}

// ── First miss: one more go ───────────────────────────────────────────────────

export function RetryNudge({
  question,
  line,
  firstPick,
  onShowMe,
}: {
  question: Question;
  /** The kind line (from helpLadder). */
  line: string;
  /** The option chosen first: it is not offered again. */
  firstPick: AnswerKey | null;
  /** The child would rather be shown: the answer and the help appear. */
  onShowMe: () => void;
}) {
  return (
    <div className="bg-retry-soft border-outline border-retry/40 rounded-card p-4 tab:p-5 grid gap-3 animate-card-pop" role="status">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0" aria-hidden="true">
          <Sparky mood="kind" size={52} />
        </div>
        <p className="flex-1 min-w-0 font-display text-title tab:text-heading text-[color:var(--practice-line-retry)] leading-snug">{line}</p>
      </div>

      {/* The first hint, on a phone only. From `tab` (700px) the working pane
          (WorkPaneDock: under the question on a tablet held upright, beside it from
          1180px) shows the same hint, since a miss opens it there, so it is not
          repeated here. Guarded by src/components/practice/__tests__/retryHintOnce.test.ts. */}
      {question.hint1 ? <div className="tab:hidden"><HintNote text={question.hint1} /></div> : null}

      <p className="text-body font-extrabold text-ink leading-snug">
        Try again: tap a different answer.
        {firstPick ? <span className="sr-only"> You chose {firstPick} first.</span> : null}
      </p>

      <Button variant="secondary" full onClick={onShowMe}>
        Show me
      </Button>
    </div>
  );
}

// ── "More help" ───────────────────────────────────────────────────────────────

/**
 * The common mistake for the option the child chose. It asks for a friendlier
 * wording of the verified note and keeps the verified note itself when that
 * does not arrive. Only drawn while "More help" is open, so nothing is asked
 * for a child who does not look.
 */
function CommonMistake({ question, pick, note }: { question: Question; pick: AnswerKey; note: string }) {
  const [aiNudge, setAiNudge] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/ai/misconception', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questionId: question.id, selected: pick }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { nudge?: string | null };
        if (!cancelled && data.nudge) setAiNudge(data.nudge);
      } catch {
        /* the verified note stays */
      }
    })();
    return () => { cancelled = true; };
  }, [question.id, pick]);

  return (
    <div className="bg-card border-outline border-line border-l-[6px] border-l-action shadow-card rounded-tile px-3.5 py-3">
      <p className="text-label font-extrabold text-ink mb-1 flex items-center gap-2">
        <Icon name="lightbulb" size={22} tone="action" /> A common mix-up
      </p>
      <p className="text-label text-ink font-semibold leading-snug">{aiNudge ?? note}</p>
    </div>
  );
}

// ── The answer and what to do next ────────────────────────────────────────────

export interface ResultPanelProps {
  /** What to show at this stage (from helpLadder.resultView). */
  view: ResultView;
  question: Question;
  /** The option the child chose first (the graded answer). */
  firstPick: AnswerKey | null;
  /** The praise line for a right first answer. */
  praise: string;
  /** Right answers in a row, counting this one. */
  streak: number;
  /** XP shown on a right first answer. A second go never earns any. */
  xpEarned: number;
  /** Opens the steps with their pictures, when the question has those (phones). */
  onPictureSteps?: () => void;
  onWatchSolution: () => void;
  onTrySimilar: () => void;
  canTrySimilar: boolean;
  onAskSparky: () => void;
  hintLevel: number;
  onHintLevelUp: (n: number) => void;
  /** Sparky's own hint starts by itself when "More help" opens (a question missed before). */
  showCoach: boolean;
  /**
   * Draws the line row instead of the default (Sparky, the line, the +XP stamp). For the
   * Adventure quest dress (src/components/adventure/QuestResult.tsx), which keeps
   * everything under the line as it is. It must carry its own `role="status"`.
   */
  lineSlot?: ReactNode;
}

/**
 * The answer and what it means: Sparky and the line, the answer after a miss,
 * the worked steps, and "More help". The buttons that move on are
 * `ResultActions`, which the screen places in its ActionBar.
 */
export function ResultPanel({
  view,
  question,
  firstPick,
  praise,
  streak,
  xpEarned,
  onPictureSteps,
  onWatchSolution,
  onTrySimilar,
  canTrySimilar,
  onAskSparky,
  hintLevel,
  onHintLevelUp,
  showCoach,
  lineSlot,
}: ResultPanelProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  // A new question, or a new stage of this one: "More help" starts closed.
  useEffect(() => { setMoreOpen(false); }, [question.id, view.stage]);

  const right = view.stage === 'right';
  const good = view.tone === 'good';
  const line = right ? praise : view.line;

  const correctIdx = 'ABCD'.indexOf(question.correctAnswer);
  const correctRaw = correctIdx >= 0 ? question[`option${correctIdx + 1}` as keyof Question] : '';
  const correctText = typeof correctRaw === 'string' ? correctRaw : '';

  // Tap, drag and build questions have no chosen option to explain. The answer is
  // on screen in this panel, so the note goes through the gate as revealed.
  const mistakeNote = !right && !question.interactionType ? optionNote(question, firstPick, true) : '';

  // Only real steps: a "solution" that only names a letter is not shown as one.
  const steps = shownSteps(question.stepByStep);
  const hasSteps = steps.length > 0;
  // After a miss with nothing worked to show (no steps, no picture steps): say so kindly
  // and offer Sparky in the open, instead of an empty solution.
  const noSolution = !right && !hasSteps && !onPictureSteps;
  const moreId = `more-help-${question.id}`;

  return (
    <div
      className={`rounded-card border-outline p-4 tab:p-5 grid gap-3 ${
        good ? 'bg-success-soft border-success/40' : 'bg-retry-soft border-retry/40'
      }`}
    >
      {/* The line, with Sparky (and the XP a right first answer earned). The live
          region is this row only, so a screen reader says the line, not every
          button and step in the panel. */}
      {lineSlot !== undefined ? lineSlot : (
      <div className="flex items-center gap-3" role="status">
        <div className={`flex-shrink-0 ${right ? 'animate-sparky-dance' : ''}`} aria-hidden="true">
          <Sparky mood={good ? 'cheering' : 'kind'} size={56} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className={`font-display text-title tab:text-heading leading-tight ${good ? 'text-[color:var(--practice-line-good)]' : 'text-[color:var(--practice-line-retry)]'}`}>{line}</h3>
          {right && streak >= 3 && (
            <p className="mt-0.5 text-label font-extrabold text-ink inline-flex items-center gap-1.5">
              <Icon name="streak" size={20} tone="star" /> {streak} in a row!
            </p>
          )}
        </div>
        {right && xpEarned > 0 && (
          <div className="animate-scale-in flex-shrink-0">
            <Stamp tone="star" icon="star" className="text-label">+{xpEarned} XP</Stamp>
          </div>
        )}
      </div>
      )}

      {/* The answer (after a miss: a right first answer already shows it in the options) */}
      {!right && correctText && (
        <div className="bg-card border-2 border-success rounded-tile px-3.5 py-3 text-success font-extrabold">
          <p className="text-label inline-flex items-center gap-1.5">
            <Icon name="check" size={20} tone="none" />
            {question.interactionType ? 'The answer' : `The answer is ${question.correctAnswer}`}
          </p>
          <p className="text-body tab:text-question leading-snug text-ink [overflow-wrap:anywhere]">
            <MathText text={correctText} />
          </p>
        </div>
      )}

      {/* After a miss: the worked steps, in the open */}
      {!right && view.steps === 'open' && hasSteps && <StepByStep steps={steps} />}
      {noSolution && <NoSolutionNote hasLesson={view.lesson !== 'none'} />}
      {!right && view.steps === 'open' && onPictureSteps && (
        <div className="tab:hidden">
          <Button variant="secondary" full icon="book" onClick={onPictureSteps}>
            See the steps with pictures
          </Button>
        </div>
      )}

      {/* Everything else, in one place */}
      <div>
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          aria-expanded={moreOpen}
          aria-controls={moreId}
          className="w-full min-h-[48px] px-4 rounded-control border-outline border-line bg-card shadow-card text-ink font-extrabold text-body flex items-center justify-between gap-2 hover:border-line-strong transition-colors"
        >
          <span className="inline-flex items-center gap-2"><Icon name="lightbulb" size={22} tone="hint" /> More help</span>
          <Icon name="chevron-down" size={20} tone="none" className={`transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`} />
        </button>
        {moreOpen && (
          <div id={moreId} className="mt-3 grid gap-3 animate-fade-in">
            {mistakeNote && firstPick && (
              <CommonMistake question={question} pick={firstPick} note={mistakeNote} />
            )}

            {/* Sparky's own hint: grounded in the verified steps, never the final answer. */}
            {!right && (
              <AiExplainInline
                key={question.id}
                endpoint="/api/ai/stuck-coach"
                body={{ questionId: question.id }}
                buttonLabel="Feeling stuck? Let Sparky help"
                heading="Sparky's hint"
                autoStart={showCoach}
              />
            )}

            {!right && question.hint1 && (
              <HintSystem
                hint1={question.hint1}
                hint2={question.hint2}
                hint3={question.hint3}
                level={Math.max(1, hintLevel)}
                onLevelUp={onHintLevelUp}
                spoken={question.speech ? question.speech.hints : undefined}
              />
            )}

            {right && view.steps === 'more' && hasSteps && <StepByStep steps={steps} />}
            {right && onPictureSteps && (
              <div className="tab:hidden">
                <Button variant="secondary" full icon="book" onClick={onPictureSteps}>
                  See the steps with pictures
                </Button>
              </div>
            )}

            {hasSteps && (
              <Button variant="secondary" full icon="play" onClick={onWatchSolution}>
                Watch the solution
              </Button>
            )}
            {canTrySimilar && (
              <Button variant="secondary" full icon="replay" onClick={onTrySimilar}>
                Try one like it
              </Button>
            )}
            <Button variant="secondary" full icon="chat" onClick={onAskSparky}>
              Ask Sparky
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The buttons that move on from an answered question, for the screen's
 * ActionBar (fixed at the bottom on a phone, under the stage from `tab`).
 * After a right answer "Next" comes first; after a miss the lesson is the one
 * main action when there is one. The lesson button shows on a phone only: from
 * `tab` the docked working pane carries "Explain it to me", and one is enough.
 */
export function ResultActions({
  view,
  onNext,
  onLesson,
}: {
  view: ResultView;
  onNext: () => void;
  /** Opens the lesson for this question ("See it move"). */
  onLesson: () => void;
}) {
  const right = view.stage === 'right';
  const next = view.next !== 'none' ? (
    <Button variant={variantOf(view.next)} className="flex-1 tab:flex-none tab:min-w-[200px]" iconEnd="arrow-right" onClick={onNext}>
      Next
    </Button>
  ) : null;
  const lesson = view.lesson !== 'none' ? (
    <Button variant={variantOf(view.lesson)} className="flex-1 tab:hidden" icon="play" onClick={onLesson}>
      {LESSON_LABEL}
    </Button>
  ) : null;
  return right ? <>{next}{lesson}</> : <>{lesson}{next}</>;
}
