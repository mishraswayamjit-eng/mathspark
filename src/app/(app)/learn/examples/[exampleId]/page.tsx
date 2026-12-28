'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Sparky from '@/components/Sparky';
import KatexRenderer from '@/components/KatexRenderer';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { logError } from '@/lib/logger';
import ExampleSkeleton from './ExampleSkeleton';

// ── Types ─────────────────────────────────────────────────────────────────────

interface StepData {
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

interface WorkedExample {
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

// ── Page ──────────────────────────────────────────────────────────────────────

export default function WorkedExampleDetailPage() {
  const params = useParams<{ exampleId: string }>();
  const exampleId = params.exampleId;

  const [example, setExample] = useState<WorkedExample | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Animation state
  const [revealedSteps, setRevealedSteps] = useState(0);
  const [showThinking, setShowThinking] = useState(false);
  const [showFinal, setShowFinal] = useState(false);
  const [showTrap, setShowTrap] = useState(false);
  const [autoRevealing, setAutoRevealing] = useState(false);

  useEffect(() => {
    fetch(`/api/worked-examples?id=${exampleId}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (data.example) {
          setExample(data.example);
        } else {
          setError("We couldn't find that example.");
        }
      })
      .catch((err) => { logError('[examples] fetch example', err); setError("We couldn't open that example. Let's try again!"); })
      .finally(() => setLoading(false));
  }, [exampleId]);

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

  // ── Loading ─────────────────────────────────────────────────────────────────

  if (loading) {
    return <ExampleSkeleton />;
  }

  if (error || !example) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Sparky explains" backHref="/learn/examples" backLabel="Back to examples" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <EmptyState
            mood="thinking"
            title={error || "We couldn't finish that. Let's try again!"}
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        </div>
      </div>
    );
  }

  const correctIdx = ['A', 'B', 'C', 'D'].indexOf(example.correctAnswer);
  const hasStarted = showThinking || revealedSteps > 0;
  const answerShown = showFinal || revealedSteps === example.stepByStep.length;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Sparky explains"
        subtitle={<><span className="capitalize">{example.topic.replace(/_/g, ' ')}</span> &middot; Grade {example.grade}</>}
        backHref="/learn/examples"
        backLabel="Back to examples"
        right={<span className="shrink-0 text-caption text-white/70">{example.difficulty}</span>}
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-4">

        {/* ── Question Card ───────────────────────────────────────────────── */}
        <Card pop pad="lg">
          <p className="text-caption text-ink-muted mb-3">
            Question{example.subTopic ? ` · ${example.subTopic}` : ''}
          </p>

          <p className="text-question text-ink">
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
          <ul className="mt-4 space-y-2">
            {example.options.map((opt, i) => {
              const isAnswer = i === correctIdx && answerShown;
              return (
                <li
                  key={opt.id}
                  className={`flex items-center gap-3 px-3 py-2.5 min-h-[48px] rounded-control border-2 ${
                    isAnswer ? 'bg-success-soft border-success' : 'bg-card border-line'
                  }`}
                >
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-caption border-2 shrink-0 ${
                    isAnswer ? 'bg-success border-success text-white' : 'bg-soft border-line text-ink'
                  }`}>
                    {i === correctIdx && showFinal ? '✓' : opt.id}
                  </span>
                  <span className="text-body text-ink">
                    {hasLatex(opt.text) ? <KatexRenderer latex={opt.text} displayMode={false} /> : opt.text}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* ── Start Button ────────────────────────────────────────────────── */}
        {!hasStarted && (
          <div className="flex gap-3">
            <Button onClick={startAutoReveal} className="flex-1">
              <Sparky mood="happy" size={24} />
              Watch Sparky solve it
            </Button>
            <Button variant="secondary" onClick={revealAll}>
              Show all
            </Button>
          </div>
        )}

        {/* ── Sparky's Thinking ───────────────────────────────────────────── */}
        {showThinking && example.sparkyThinking.length > 0 && (
          <Card className="animate-fade-in">
            <div className="flex items-start gap-3">
              <div className="shrink-0"><Sparky mood="thinking" size={40} /></div>
              <div className="flex-1 space-y-2">
                <p className="text-caption text-ink-muted">
                  Sparky&apos;s thinking...
                </p>
                {example.sparkyThinking.map((thought, i) => (
                  <p
                    key={i}
                    className="text-label text-ink animate-fade-in"
                    style={{ animationDelay: `${i * 300}ms`, animationFillMode: 'backwards' }}
                  >
                    {thought}
                  </p>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* ── Steps ───────────────────────────────────────────────────────── */}
        {revealedSteps > 0 && (
          <ol className="space-y-3">
            {example.stepByStep.slice(0, revealedSteps).map((step, i) => (
              <li
                key={step.stepNumber}
                className="ui-card animate-fade-in"
                style={{ animationDelay: `${i * 120}ms`, animationFillMode: 'backwards' }}
              >
                <div className="flex items-start gap-3">
                  {/* Step number circle */}
                  <div className="w-8 h-8 rounded-full bg-soft border-2 border-line flex items-center justify-center text-ink text-caption shrink-0">
                    {step.stepNumber}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Instruction */}
                    <p className="text-body text-ink">
                      {hasLatex(step.instruction) ? (
                        <KatexRenderer latex={step.instruction} displayMode={false} />
                      ) : (
                        step.instruction
                      )}
                    </p>

                    {/* LaTeX formula */}
                    {step.latex && (
                      <div className="bg-soft rounded-note px-3 py-2 border-2 border-line overflow-x-auto">
                        <KatexRenderer latex={step.latex} displayMode className="block" />
                      </div>
                    )}

                    {/* Sparky narration */}
                    {step.sparkyNarration && (
                      <div className="flex items-start gap-2 bg-soft rounded-note px-3 py-2">
                        <span className="shrink-0" aria-hidden="true">💬</span>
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

        {/* ── Final Answer ────────────────────────────────────────────────── */}
        {showFinal && example.finalAnswer && (
          <div className="bg-success-soft rounded-card p-4 border-2 border-success animate-fade-in">
            <div className="flex items-start gap-3">
              <div className="shrink-0"><Sparky mood="celebrating" size={40} /></div>
              <div className="flex-1">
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
              <div className="text-2xl shrink-0" aria-hidden="true">⚠️</div>
              <div className="flex-1">
                <p className="text-body font-extrabold text-retry mb-1">Trap warning!</p>
                <p className="text-label text-ink">{example.trapWarning.text}</p>
                {example.trapWarning.sparkyWarning && (
                  <div className="flex items-start gap-2 mt-2 bg-card rounded-note px-3 py-2 border-2 border-line">
                    <div className="shrink-0"><Sparky mood="encouraging" size={24} /></div>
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
            <p className="text-caption mb-2">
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

        {/* ── Navigation ──────────────────────────────────────────────────── */}
        <div className="flex gap-3 pt-2">
          <Button href="/learn/examples" variant={hasStarted ? 'primary' : 'secondary'} className="flex-1">
            More examples <span aria-hidden="true">→</span>
          </Button>
          <Button href="/chapters" variant="secondary">
            Home
          </Button>
        </div>
      </div>
    </div>
  );
}
