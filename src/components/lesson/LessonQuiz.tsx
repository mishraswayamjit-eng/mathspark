'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { publishScreenContext, clearScreenContext } from '@/lib/sparkyContext';
import { quizScreenContext } from '@/lib/screenNotes';
import KatexRenderer from '@/components/KatexRenderer';
import Card from '@/components/ui/Card';
import Button, { buttonClass } from '@/components/ui/Button';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Icon from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import type { QuizQuestion } from '@/types/lesson';
import { answerFormatHint, isQuizAnswerRight } from './quizAnswer';

interface LessonQuizProps {
  questions: QuizQuestion[];
  onComplete: (score: number, total: number) => void;
  /** The lesson level's name, for Sparky's screen note. */
  title?: string;
}

function hasLatex(text: string): boolean {
  return /[\\{]/.test(text);
}

// What Sparky says first after a miss, before showing the answer.
const MISS_LINES = [
  "Not quite — let's look at it together.",
  'Good try! Here is how it comes out.',
  'Almost! Have a look at this one.',
];

export default function LessonQuiz({ questions, onComplete, title }: LessonQuizProps) {
  const [qIndex, setQIndex] = useState(0);
  const [input, setInput] = useState('');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'miss' | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  // The running score, for the moment the quiz ends (state may not have caught up yet).
  const scoreRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const q = questions[qIndex];
  const isLast = qIndex === questions.length - 1;
  const formatHint = answerFormatHint(q.answer);

  // Tell Sparky the quiz question on screen and, once answered, how it was marked.
  // SAFETY: never the answer.
  useEffect(() => {
    publishScreenContext(quizScreenContext(title, q.question, feedback));
  }, [title, q.question, feedback]);
  useEffect(() => () => clearScreenContext(), []);

  // Focus input on new question
  useEffect(() => {
    inputRef.current?.focus();
  }, [qIndex]);

  // After a miss the child reads the answer and taps to go on: put the button under their finger.
  useEffect(() => {
    if (feedback === 'miss') continueRef.current?.focus();
  }, [feedback]);

  // Leaving the quiz: nothing fires afterwards.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  /** On to the next question, or the end of the quiz. */
  const advance = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFeedback(null);
    setInput('');
    setShowHint(false);
    if (isLast) {
      onCompleteRef.current(scoreRef.current, questions.length);
    } else {
      setQIndex((i) => i + 1);
    }
  }, [isLast, questions.length]);

  const check = useCallback(() => {
    if (!input.trim() || feedback) return;

    if (isQuizAnswerRight(input, q.answer)) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      setStreak((s) => s + 1);
      setFeedback('correct');
      // A right answer moves on by itself after a moment.
      timerRef.current = setTimeout(advance, 1200);
    } else {
      setStreak(0);
      // A miss stays up until the child has read the answer and taps to go on.
      setFeedback('miss');
    }
  }, [input, feedback, q.answer, advance]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !feedback) {
        check();
      }
    },
    [check, feedback],
  );

  // The quiz on the lesson stage: the question large on the stage card, the
  // buttons in an ActionBar (fixed to the bottom on a phone), Sparky beside it
  // from 1180px. Grading, timing and saving are unchanged.
  return (
    <div className="animate-fade-in">
      <Stage
        sideWidth="narrow"
        stage={
          <Card pop tape pad="none" className="px-4 pt-6 pb-5 tab:px-8 tab:pt-8 tab:pb-7">
            {/* Header: score + streak + progress */}
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-label font-extrabold text-ink">
                  <Icon name="star" tone="star" size={22} />
                  {score}/{questions.length}
                </span>
                {streak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-label font-extrabold text-ink animate-pop-in">
                    <Icon name="streak" tone="sparky" size={22} />
                    {streak} streak!
                  </span>
                )}
              </div>
              <p className="text-label text-ink-muted">
                Q{qIndex + 1} of {questions.length}
              </p>
            </div>

            {/* Progress bar */}
            <div className="w-full h-3 ui-meter mb-5">
              <div
                className="h-full rounded-full ui-hatch [--hatch-a:var(--color-action)] [--hatch-b:var(--color-action-dark)] transition-[width] duration-500"
                style={{
                  width: `${((qIndex + 1) / questions.length) * 100}%`,
                }}
              />
            </div>

            <div key={qIndex} className="animate-fade-in mx-auto max-w-[640px]">
              {/* Story box for word problems */}
              {q.story && (
                <div className="bg-soft border-2 border-line rounded-control px-4 py-3 mb-4">
                  <p className="inline-flex items-center gap-1.5 text-caption font-extrabold text-ink-muted mb-1">
                    <Icon name="book" size={18} className="[--icon-fill:transparent]" />Story
                  </p>
                  <p className="text-body tab:text-question text-ink">{q.story}</p>
                </div>
              )}

              {/* Question */}
              <div className="px-2 py-4 tab:py-6 mb-4 text-center">
                {hasLatex(q.question) ? (
                  <KatexRenderer latex={q.question} displayMode className="text-question tab:text-stage" />
                ) : (
                  <p className="text-question tab:text-stage font-bold text-ink">{q.question}</p>
                )}
              </div>

              {/* Input */}
              <div className="relative mb-4 max-w-[480px] mx-auto">
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={!!feedback}
                  placeholder="Your answer..."
                  aria-label="Your answer"
                  aria-describedby={formatHint ? 'quiz-format-hint' : undefined}
                  className={`w-full min-h-[56px] tab:min-h-[64px] px-4 py-3 rounded-control text-center text-question tab:text-stage font-extrabold border-2 transition-colors placeholder:text-ink-muted placeholder:font-semibold ${
                    feedback === 'correct'
                      ? 'border-success bg-success-soft text-success'
                      : feedback === 'miss'
                      ? 'border-retry bg-retry-soft text-ink'
                      : 'border-line-strong bg-card text-ink focus:border-action'
                  }`}
                />
                {/* How to write the answer, when it carries a unit. The numbers are left blank. */}
                {formatHint && !feedback && (
                  <p id="quiz-format-hint" className="text-label text-ink-muted text-center mt-2">
                    Write it like this: {formatHint}
                  </p>
                )}
              </div>

              {/* Feedback message */}
              <div aria-live="polite">
                {feedback === 'correct' && (
                  <div className="text-center mb-2 animate-pop-in">
                    <p className="inline-flex items-center gap-1.5 text-body font-extrabold text-success">
                      <Icon name="check" tone="success" size={24} />Great job!
                    </p>
                  </div>
                )}
                {feedback === 'miss' && (
                  <div className="ui-hint mb-2 text-center animate-fade-in">
                    <p className="text-label">
                      {MISS_LINES[qIndex % MISS_LINES.length]}
                    </p>
                    <p className="text-body font-extrabold mt-1">
                      The answer is {q.answer}
                    </p>
                  </div>
                )}
              </div>

              {showHint && !feedback && (
                <div role="note" className="ui-hint mt-2 animate-fade-in flex items-start gap-2">
                  <Icon name="lightbulb" size={22} className="shrink-0 [--icon-fill:transparent]" />
                  <p className="text-label">{q.hint}</p>
                </div>
              )}
            </div>
          </Card>
        }
        footer={
          <ActionBar aria-label="Answer buttons" className="tab:justify-end">
            {/* After a miss: the child goes on when they have read the answer */}
            {feedback === 'miss' && (
              <button
                ref={continueRef}
                type="button"
                onClick={advance}
                className={buttonClass({ className: 'flex-1 tab:flex-none tab:min-w-[220px]' })}
              >
                {isLast ? 'Finish' : 'Next question'}
              </button>
            )}

            {/* Hint toggle */}
            {!feedback && (
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                aria-expanded={showHint}
                className={buttonClass({ variant: 'secondary', className: 'tab:min-w-[180px]' })}
              >
                <Icon name="hint" size={24} />
                {showHint ? 'Hide hint' : 'Need a hint?'}
              </button>
            )}

            {/* Check button (still there, resting, while a right answer moves on by itself) */}
            {feedback !== 'miss' && (
              <Button onClick={check} disabled={!input.trim() || feedback === 'correct'} className="flex-1 tab:flex-none tab:min-w-[220px]">
                Check
              </Button>
            )}
          </ActionBar>
        }
        side={
          <div className="hidden min-[1180px]:block">
            <Note sparky={feedback === 'correct' ? 'cheering' : feedback === 'miss' ? 'kind' : 'thinking'} sparkySize={64} title="Sparky says">
              {feedback === 'correct'
                ? 'Spot on. On to the next one!'
                : feedback === 'miss'
                ? 'Read the answer, then tap to go on. You will get the next one!'
                : 'Take your time. Type your answer, then press Check.'}
            </Note>
          </div>
        }
      />
    </div>
  );
}
