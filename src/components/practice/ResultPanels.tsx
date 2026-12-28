'use client';

import { useEffect, useState } from 'react';
import KatexRenderer from '@/components/KatexRenderer';
import StepByStep from '@/components/StepByStep';
import HintSystem from '@/components/HintSystem';
import Sparky from '@/components/Sparky';
import AiExplainInline from '@/components/AiExplainInline';
import Button from '@/components/ui/Button';
import type { ButtonVariant } from '@/components/ui/Button';
import type { Question, AnswerKey } from '@/types';
import type { ButtonRank, ResultView } from './helpLadder';

// What the child sees once a question is answered. The rules (what shows at
// which stage) live in helpLadder.ts; these parts only draw them.
//
//   RetryNudge    first miss: a kind line, the first hint, "Show me". The
//                 answer is not shown and the options stay open for one more go.
//   ResultPanel   the answer, then one main action, the worked steps, and
//                 everything else under "More help".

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
    <p role="note" className="bg-hint rounded-control border-2 border-line px-4 py-3 text-label font-semibold text-ink leading-relaxed [overflow-wrap:anywhere]">
      <span aria-hidden="true">💡 </span>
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
    <div className="bg-retry-soft border-2 border-ink rounded-card px-4 py-3 space-y-3 animate-card-pop" role="status">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0" aria-hidden="true">
          <Sparky mood="encouraging" size={44} />
        </div>
        <p className="flex-1 min-w-0 font-display text-title text-ink leading-snug">{line}</p>
      </div>

      {question.hint1 ? <HintNote text={question.hint1} /> : null}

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
    <div className="bg-white border-l-[6px] border-action rounded-note px-3 py-2">
      <p className="text-label font-extrabold text-ink mb-1">
        <span aria-hidden="true">🧠</span> A common mix-up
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
  onNext: () => void;
  /** Opens the lesson for this question ("See it move"). */
  onLesson: () => void;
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
}

export function ResultPanel({
  view,
  question,
  firstPick,
  praise,
  streak,
  xpEarned,
  onNext,
  onLesson,
  onPictureSteps,
  onWatchSolution,
  onTrySimilar,
  canTrySimilar,
  onAskSparky,
  hintLevel,
  onHintLevelUp,
  showCoach,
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

  const noteRaw = !right && firstPick ? question[`misconception${firstPick}` as keyof Question] : '';
  // Tap, drag and build questions have no chosen option to explain.
  const mistakeNote = typeof noteRaw === 'string' && !question.interactionType ? noteRaw : '';

  const hasSteps = Array.isArray(question.stepByStep) && question.stepByStep.length > 0;
  const moreId = `more-help-${question.id}`;

  const nextButton = view.next !== 'none' ? (
    <Button variant={variantOf(view.next)} full onClick={onNext}>
      Next <span aria-hidden="true">→</span>
    </Button>
  ) : null;

  // Phones and tablets only: on wide screens the side pane beside the question
  // already carries the lesson as its main button, and one is enough.
  const lessonButton = view.lesson !== 'none' ? (
    <div className="lg:hidden">
      <Button variant={variantOf(view.lesson)} full onClick={onLesson}>
        <span aria-hidden="true">✨</span> {LESSON_LABEL}
      </Button>
    </div>
  ) : null;

  return (
    <div className="px-4 pt-4 pb-6 space-y-3" role="status">
      {/* The line, with Sparky */}
      <div className="flex items-center gap-3">
        <div className={`flex-shrink-0 ${right ? 'animate-sparky-dance' : ''}`} aria-hidden="true">
          <Sparky mood={good ? 'celebrating' : 'encouraging'} size={56} />
        </div>
        <div className="flex-1 min-w-0">
          {right && streak >= 3 && (
            <p className="text-label font-extrabold text-success">
              <span aria-hidden="true">🔥</span> {streak} in a row!
            </p>
          )}
          <h3 className={`font-display text-heading leading-tight ${good ? 'text-success' : 'text-ink'}`}>{line}</h3>
        </div>
        {right && xpEarned > 0 && (
          <div className="animate-scale-in flex-shrink-0 bg-white border-2 border-line rounded-control px-3 py-1">
            <span className="text-label font-extrabold text-ink whitespace-nowrap">
              <span aria-hidden="true">⭐</span> +{xpEarned} XP
            </span>
          </div>
        )}
      </div>

      {/* The answer (after a miss: a right first answer already shows it in the options) */}
      {!right && correctText && (
        <div className="bg-success-soft text-success rounded-note px-3 py-2 font-extrabold">
          <p className="text-label">
            <span aria-hidden="true">✅</span>{' '}
            {question.interactionType ? 'The answer' : `The answer is ${question.correctAnswer}`}
          </p>
          <p className="text-body leading-snug [overflow-wrap:anywhere]">
            <MathText text={correctText} />
          </p>
        </div>
      )}

      {/* Right answer: on to the next one first, the lesson beside it */}
      {right && nextButton}
      {right && lessonButton}

      {/* After a miss: the lesson is the one main action, then the worked steps */}
      {!right && lessonButton}
      {!right && view.steps === 'open' && hasSteps && <StepByStep steps={question.stepByStep} />}
      {!right && view.steps === 'open' && onPictureSteps && (
        <div className="lg:hidden">
          <Button variant="secondary" full onClick={onPictureSteps}>
            <span aria-hidden="true">📖</span> See the steps with pictures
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
          className="w-full min-h-[48px] px-4 rounded-control border-2 border-line bg-white text-ink font-extrabold text-label flex items-center justify-between gap-2 hover:border-ink transition-colors"
        >
          <span><span aria-hidden="true">🧰</span> More help</span>
          <span aria-hidden="true">{moreOpen ? '▲' : '▼'}</span>
        </button>
        {moreOpen && (
          <div id={moreId} className="mt-3 space-y-3 animate-fade-in">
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

            {/* Room above for the little Sparky that sits on the hint box's top edge. */}
            {!right && question.hint1 && (
              <div className="pt-4">
                <HintSystem
                  hint1={question.hint1}
                  hint2={question.hint2}
                  hint3={question.hint3}
                  level={Math.max(1, hintLevel)}
                  onLevelUp={onHintLevelUp}
                  spoken={question.speech ? question.speech.hints : undefined}
                />
              </div>
            )}

            {right && view.steps === 'more' && hasSteps && <StepByStep steps={question.stepByStep} />}
            {right && onPictureSteps && (
              <div className="lg:hidden">
                <Button variant="secondary" full onClick={onPictureSteps}>
                  <span aria-hidden="true">📖</span> See the steps with pictures
                </Button>
              </div>
            )}

            {hasSteps && (
              <Button variant="secondary" full onClick={onWatchSolution}>
                <span aria-hidden="true">🎬</span> Watch the solution
              </Button>
            )}
            {canTrySimilar && (
              <Button variant="secondary" full onClick={onTrySimilar}>
                <span aria-hidden="true">🔄</span> Try one like it
              </Button>
            )}
            <Button variant="secondary" full onClick={onAskSparky}>
              <span aria-hidden="true">💬</span> Ask Sparky
            </Button>
          </div>
        )}
      </div>

      {!right && nextButton}
    </div>
  );
}
