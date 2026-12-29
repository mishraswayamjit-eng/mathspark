'use client';

import { useMemo, useState } from 'react';
import type { ConceptItem, ConceptModule } from '@/types/conceptTrainer';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { Note } from '@/components/lesson/learnParts';
import ConceptVisualView from './ConceptVisual';
import { positionLetter, seededShuffle, stepShuffleKey } from './shuffleChoices';

interface Props {
  module: ConceptModule;
  item: ConceptItem;
  index: number;      // 1-based position within the module
  total: number;
  onBack: () => void;
  onNext: (() => void) | null;
}

/**
 * The three-thinking-steps flow for a single concept item. Steps unlock
 * progressively: you must choose the correct option for a step before the next
 * one reveals. Every option shows its diagnostic feedback (naming the
 * misconception) — a wrong pick is a teaching moment, not a dead end.
 *
 * The data lists the correct choice first, so each step's choices are shown in
 * a seeded shuffled order (same order every visit, different per step) and
 * lettered A/B/C by position. `picked` keeps the choice's stored letter, so the
 * feedback shown is always the chosen choice's own.
 */
export default function ConceptItemView({ module, item, index, total, onBack, onNext }: Props) {
  // picked[i] = the letter the student has selected for step i (or undefined)
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [hintOpen, setHintOpen] = useState<Record<number, boolean>>({});

  // Display order of each step's choices.
  const orders = useMemo(
    () => item.steps.map((step, i) => seededShuffle(step.choices, stepShuffleKey(module.code, item.code, i, step.prompt))),
    [module.code, item],
  );

  const isStepDone = (i: number): boolean => {
    const letter = picked[i];
    if (!letter) return false;
    const choice = item.steps[i].choices.find((c) => c.letter === letter);
    return !!choice?.isCorrect;
  };

  // A step is visible once all earlier steps are answered correctly.
  const revealedCount = (() => {
    let n = 1;
    for (let i = 0; i < item.steps.length; i++) {
      if (isStepDone(i)) n = i + 2;
      else break;
    }
    return Math.min(n, item.steps.length);
  })();

  const allDone = item.steps.every((_, i) => isStepDone(i));

  return (
    <div className="max-w-lg mx-auto px-4 pt-5 pb-24 animate-fade-in">
      <p className="text-caption text-ink-muted">
        {module.title} · Item {index} of {total}
      </p>
      <h2 className="font-display text-heading text-ink mt-1 mb-3">{item.title}</h2>

      {/* Story */}
      <Card className="mb-5">
        <p className="text-body text-ink">{item.story}</p>
      </Card>

      {/* Steps */}
      {item.steps.map((step, i) => {
        if (i >= revealedCount) return null;
        const chosen = picked[i];
        const done = isStepDone(i);
        return (
          <div key={i} className="mb-5">
            <div className="flex items-start gap-2 mb-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-caption text-white shrink-0 ${
                  done ? 'bg-success' : 'bg-action'
                }`}
                aria-hidden="true"
              >
                {done ? '✓' : i + 1}
              </span>
              <p className="text-body font-extrabold text-ink">{step.prompt}</p>
            </div>

            <div className="space-y-2">
              {orders[i].map((c, pos) => {
                const isChosen = chosen === c.letter;
                const showState = isChosen;
                let cls = 'border-line bg-card';
                if (showState && c.isCorrect) cls = 'border-success bg-success-soft';
                else if (showState && !c.isCorrect) cls = 'border-retry bg-retry-soft';
                // Lock further changes once the step is correctly answered.
                const locked = done;
                return (
                  <button
                    key={c.letter}
                    type="button"
                    disabled={locked}
                    onClick={() => setPicked((p) => ({ ...p, [i]: c.letter }))}
                    className={`w-full text-left rounded-control border-2 px-4 py-3 transition-colors min-h-[48px] ${cls} ${
                      locked ? 'cursor-default' : 'hover:border-ink active:scale-[0.99]'
                    }`}
                  >
                    <span className="flex items-start gap-2">
                      <span className="text-label font-extrabold text-ink-muted">{positionLetter(pos)}</span>
                      <span className="text-label text-ink">{c.text}</span>
                    </span>
                    {showState && (
                      <span
                        className={`block text-label mt-1.5 pl-5 ${
                          c.isCorrect ? 'text-ink' : 'text-retry'
                        }`}
                      >
                        <span aria-hidden="true">{c.isCorrect ? '✓ ' : '↻ '}</span>
                        {c.feedback}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Per-step hint */}
            {!done && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setHintOpen((h) => ({ ...h, [i]: !h[i] }))}
                  aria-expanded={!!hintOpen[i]}
                  className="text-action text-label font-extrabold min-h-[48px]"
                >
                  {hintOpen[i] ? 'Hide hint' : <>Need a hint? <span aria-hidden="true">💡</span></>}
                </button>
                {hintOpen[i] && (
                  <p className="ui-hint text-label mt-1" role="note">
                    {step.hint}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Solution / visual / explain — revealed once all steps are correct */}
      {allDone && (
        <div className="animate-slide-up space-y-4">
          {item.visual && (
            <Card>
              <p className="text-caption text-ink-muted mb-2">
                Picture it
              </p>
              <ConceptVisualView visual={item.visual} />
            </Card>
          )}

          <div className="bg-success-soft rounded-card p-4 border-2 border-success">
            <p className="text-label font-extrabold text-success mb-2">Worked solution</p>
            <ol className="space-y-1.5">
              {item.solution.map((s, i) => (
                <li key={i} className="text-label text-ink flex gap-2">
                  <span className="font-extrabold">{i + 1}.</span>
                  <span>{s.text}</span>
                </li>
              ))}
            </ol>
            <p className="text-body font-extrabold text-ink mt-3">
              Answer: {item.answer}{item.unit ? ` ${item.unit}` : ''}
            </p>
            {item.check && (
              <p className="text-label text-ink mt-2"><span aria-hidden="true">✓ </span>Check: {item.check}</p>
            )}
          </div>

          {item.explain && (
            <Note label="Why it works">{item.explain}</Note>
          )}

          <div className="flex gap-3">
            <Button variant="secondary" onClick={onBack} className="flex-1">
              Back to list
            </Button>
            {onNext && (
              <Button onClick={onNext} className="flex-1">
                Next item <span aria-hidden="true">→</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
