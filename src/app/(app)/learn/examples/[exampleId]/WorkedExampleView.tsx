'use client';

import { useState } from 'react';
import Sparky from '@/components/Sparky';
import KatexRenderer from '@/components/KatexRenderer';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Icon from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import TopicSticker from '@/components/ui/TopicSticker';
import { subjectLook } from '@/components/lesson/learnLooks';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface StepData {
  stepNumber: number;
  instruction: string;
  latex: string;
  sparkyNarration: string;
  revealDelay: number;
}

interface Option {
  id: string;
  text: string;
}

interface TrapWarning {
  exists: boolean;
  text: string;
  sparkyWarning: string;
}

interface FinalAnswer {
  text: string;
  sparkyReaction: string;
}

export interface WorkedExample {
  id: string;
  grade: number;
  topic: string;
  subTopic: string;
  difficulty: string;
  questionText: string;
  questionLatex: string;
  options: Option[];
  correctAnswer: string;
  correctAnswerText: string;
  sparkyThinking: string[];
  stepByStep: StepData[];
  finalAnswer: FinalAnswer;
  trapWarning: TrapWarning;
  hints: string[];
  practiceQuestionIds: string[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function hasLatex(text: string): boolean {
  return text.includes('\\');
}

/** Opens fully revealed (the developer story page only). */
export type RevealStart = 'start' | 'all';

/**
 * One worked example as a walkthrough on the lesson stage:
 *
 *   stage  the question and its options, then the steps as they are revealed
 *          (the working, large);
 *   side   Sparky's thinking, the answer, the trap warning and quick hints
 *          (under the stage on a phone and tablet, beside it from 1180px);
 *   footer Watch Sparky solve it / Show all, then More examples / Home, in an
 *          ActionBar (fixed to the bottom on a phone).
 *
 * The reveal timing is unchanged.
 */
export default function WorkedExampleView({ example, start = 'start' }: { example: WorkedExample; start?: RevealStart }) {
  const all = start === 'all';
  // Animation state
  const [revealedSteps, setRevealedSteps] = useState(all ? example.stepByStep.length : 0);
  const [showThinking, setShowThinking] = useState(all);
  const [showFinal, setShowFinal] = useState(all);
  const [showTrap, setShowTrap] = useState(all && !!example.trapWarning?.exists);
  const [autoRevealing, setAutoRevealing] = useState(false);

  // Auto-reveal steps with animation delays
  function startAutoReveal() {
    if (!example || autoRevealing) return;
    setAutoRevealing(true);
    setShowThinking(true);

    // Reveal steps one by one with delays
    const steps = example.stepByStep;
    let delay = 1200; // Start after thinking bubble appears

    steps.forEach((step, i) => {
      const stepDelay = (step.revealDelay ?? 1.5) * 1000;
      delay += stepDelay;
      setTimeout(() => {
        setRevealedSteps(i + 1);
      }, delay);
    });

    // Show final answer after all steps
    delay += 1000;
    setTimeout(() => {
      setShowFinal(true);
    }, delay);

    // Show trap warning if exists
    if (example.trapWarning?.exists) {
      delay += 800;
      setTimeout(() => {
        setShowTrap(true);
      }, delay);
    }

    setTimeout(() => {
      setAutoRevealing(false);
    }, delay + 500);
  }

  // Manual reveal: show everything at once
  function revealAll() {
    if (!example) return;
    setShowThinking(true);
    setRevealedSteps(example.stepByStep.length);
    setShowFinal(true);
    if (example.trapWarning?.exists) setShowTrap(true);
  }

  const correctIdx = ['A', 'B', 'C', 'D'].indexOf(example.correctAnswer);
  const hasStarted = showThinking || revealedSteps > 0;
  const answerShown = showFinal || revealedSteps === example.stepByStep.length;
  const look = subjectLook(example.topic);

  const moreLinks = (
    <>
      <Button href="/chapters" variant="secondary" className="tab:min-w-[140px]">
        Home
      </Button>
      <Button href="/learn/examples" variant={hasStarted ? 'primary' : 'secondary'} iconEnd="arrow-right" className="flex-1 tab:flex-none tab:min-w-[220px]">
        More examples
      </Button>
    </>
  );

  return (
    <div className="px-3 pt-5 tab:px-0 tab:pt-1">
      <Stage
        stage={
          <div className="space-y-4">
            {/* ── Question Card ───────────────────────────────────────────────── */}
            <Card pop tape pad="none" className="px-4 pt-7 pb-5 tab:px-8 tab:pt-9 tab:pb-7">
              <div className="flex items-center gap-3 mb-3">
                <TopicSticker family={look.family} icon={look.icon} size="sm" />
                <p className="text-caption font-extrabold text-ink-muted">
                  Question{example.subTopic ? ` · ${example.subTopic}` : ''}
                </p>
              </div>

              <p className="text-question tab:text-stage font-bold text-ink">
                {hasLatex(example.questionText) ? (
                  <KatexRenderer latex={example.questionText} displayMode={false} />
                ) : (
                  example.questionText
                )}
              </p>

              {example.questionLatex && (
                <div className="mt-3 overflow-x-auto p-3 bg-soft rounded-note border-2 border-line">
                  <KatexRenderer latex={example.questionLatex} displayMode className="block" />
                </div>
              )}

              {/* Options */}
              <ul className="mt-5 grid grid-cols-1 gap-2 tab:grid-cols-2 tab:gap-3">
                {example.options.map((opt, i) => {
                  const isAnswer = i === correctIdx && answerShown;
                  return (
                    <li
                      key={opt.id}
                      className={`flex items-center gap-3 px-3 py-2.5 min-h-[52px] rounded-control border-2 ${
                        isAnswer ? 'bg-success-soft border-success' : 'bg-card border-line'
                      }`}
                    >
                      <span className={`w-8 h-8 rounded-full grid place-items-center text-caption font-extrabold border-2 shrink-0 [--icon-fill:transparent] ${
                        isAnswer ? 'bg-success border-[color:var(--fill-outline)] text-white' : 'bg-card border-line-strong text-ink'
                      }`}>
                        {i === correctIdx && showFinal ? <Icon name="check" size={18} title="Answer" /> : opt.id}
                      </span>
                      <span className="text-body text-ink">
                        {hasLatex(opt.text) ? <KatexRenderer latex={opt.text} displayMode={false} /> : opt.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {/* ── Steps (the working) ─────────────────────────────────────────── */}
            {revealedSteps > 0 && (
              <ol className="relative space-y-3">
                {example.stepByStep.slice(0, revealedSteps).map((step, i) => (
                  <li
                    key={step.stepNumber}
                    className="ui-card animate-fade-in tab:px-6 tab:py-5"
                    style={{ animationDelay: `${Math.min(i * 80, 400)}ms`, animationFillMode: 'backwards' }}
                  >
                    <div className="flex items-start gap-3">
                      {/* Step number circle */}
                      <div className="w-9 h-9 rounded-full bg-action-soft border-2 border-[color:var(--color-sticker-edge)] grid place-items-center font-display text-label text-ink shrink-0">
                        {step.stepNumber}
                      </div>

                      <div className="flex-1 min-w-0 space-y-2">
                        {/* Instruction */}
                        <p className="text-body tab:text-question text-ink">
                          {hasLatex(step.instruction) ? (
                            <KatexRenderer latex={step.instruction} displayMode={false} />
                          ) : (
                            step.instruction
                          )}
                        </p>

                        {/* LaTeX formula */}
                        {step.latex && (
                          <div className="bg-soft rounded-note px-3 py-2 border-2 border-line overflow-x-auto tab:text-question">
                            <KatexRenderer latex={step.latex} displayMode className="block" />
                          </div>
                        )}

                        {/* Sparky narration */}
                        {step.sparkyNarration && (
                          <div className="flex items-start gap-2 bg-soft rounded-note px-3 py-2">
                            <Icon name="chat" size={20} className="shrink-0 mt-0.5 text-ink-muted [--icon-fill:transparent]" />
                            <p className="text-label text-ink-muted">
                              {step.sparkyNarration}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        }
        footer={
          <ActionBar aria-label="Example buttons" className="tab:justify-end">
            {/* ── Start buttons, then where to go next ── */}
            {!hasStarted ? (
              <>
                <Button variant="secondary" onClick={revealAll}>
                  Show all
                </Button>
                <Button onClick={startAutoReveal} icon="play" className="flex-1 tab:flex-none tab:min-w-[240px]">
                  Watch Sparky solve it
                </Button>
              </>
            ) : (
              moreLinks
            )}
          </ActionBar>
        }
        side={
          <div className="space-y-4">
            {/* Before it starts: Sparky's invitation, and (from `tab`) the ways out. */}
            {!hasStarted ? (
              <>
                <div className="hidden min-[1180px]:block">
                  <Note title="Sparky says" sparky="hello" sparkySize={56}>
                    Have a think first. Then watch me solve it, one step at a time.
                  </Note>
                </div>
                <div className="flex gap-3">{moreLinks}</div>
              </>
            ) : null}

            {/* ── Sparky's Thinking ───────────────────────────────────────────── */}
            {showThinking && example.sparkyThinking.length > 0 && (
              <Card className="animate-fade-in">
                <div className="flex items-start gap-3">
                  <div className="shrink-0"><Sparky mood="thinking" size={48} /></div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-caption font-extrabold text-ink-muted">
                      Sparky&apos;s thinking...
                    </p>
                    {example.sparkyThinking.map((thought, i) => (
                      <p
                        key={i}
                        className="text-label text-ink animate-fade-in"
                        style={{ animationDelay: `${Math.min(i * 120, 400)}ms`, animationFillMode: 'backwards' }}
                      >
                        {thought}
                      </p>
                    ))}
                  </div>
                </div>
              </Card>
            )}

            {/* ── Final Answer ────────────────────────────────────────────────── */}
            {showFinal && example.finalAnswer && (
              <div className="bg-success-soft rounded-card p-4 border-2 border-success animate-fade-in">
                <div className="flex items-start gap-3">
                  <div className="shrink-0"><Sparky mood="celebrating" size={48} /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-body font-extrabold text-success mb-1">Answer: {example.correctAnswer}</p>
                    <p className="text-body text-ink">{example.finalAnswer.text}</p>
                    {example.finalAnswer.sparkyReaction && (
                      <p className="text-label text-ink mt-1.5">
                        {example.finalAnswer.sparkyReaction}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── Trap Warning ────────────────────────────────────────────────── */}
            {showTrap && example.trapWarning?.exists && (
              <div className="bg-retry-soft rounded-card p-4 border-2 border-retry animate-fade-in">
                <div className="flex items-start gap-3">
                  <Icon name="flag" size={28} tone="retry" className="shrink-0 text-ink" />
                  <div className="flex-1 min-w-0">
                    <p className="text-body font-extrabold text-retry mb-1">Trap warning!</p>
                    <p className="text-label text-ink">{example.trapWarning.text}</p>
                    {example.trapWarning.sparkyWarning && (
                      <div className="flex items-start gap-2 mt-2 bg-card rounded-note px-3 py-2 border-2 border-line">
                        <div className="shrink-0"><Sparky mood="encouraging" size={32} /></div>
                        <p className="text-label text-ink">
                          {example.trapWarning.sparkyWarning}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── Hints ───────────────────────────────────────────────────────── */}
            {showFinal && example.hints && example.hints.length > 0 && (
              <div className="ui-hint">
                <p className="text-caption font-extrabold mb-2">
                  Quick hints
                </p>
                <ol className="space-y-1.5">
                  {example.hints.map((hint, i) => (
                    <li key={i} className="flex items-start gap-2 text-label">
                      <span className="shrink-0">{i + 1}.</span>
                      <span>{hint}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}
