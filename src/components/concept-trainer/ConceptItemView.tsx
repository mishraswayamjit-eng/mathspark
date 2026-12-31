'use client';

import { useMemo, useState } from 'react';
import type { ConceptItem, ConceptModule } from '@/types/conceptTrainer';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Icon from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import { InfoBox } from '@/components/lesson/learnParts';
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

  // The trainer on the lesson stage: the story and the thinking steps on the
  // stage card; Sparky, the picture and the worked solution in the side pane
  // (under the card on a phone and tablet, beside it from 1180px); Back to list
  // and Next item in an ActionBar once every step is done.
  return (
    <div className="px-3 pt-5 tab:px-0 tab:pt-1 animate-fade-in">
      <Stage
        sideWidth="narrow"
        stage={
          <Card pop tape pad="none" className="px-4 pt-7 pb-5 tab:px-8 tab:pt-9 tab:pb-7">
            <p className="text-caption font-extrabold text-ink-muted">
              {module.title} · Item {index} of {total}
            </p>
            <h2 className="font-display text-heading tab:text-display text-ink mt-1 mb-3">{item.title}</h2>

            {/* Story */}
            <div className="bg-soft border-outline border-line rounded-control px-4 py-3 mb-6">
              <p className="text-body tab:text-question text-ink max-w-[65ch]">{item.story}</p>
            </div>

            {/* Steps */}
            {item.steps.map((step, i) => {
              if (i >= revealedCount) return null;
              const chosen = picked[i];
              const done = isStepDone(i);
              return (
                <div key={i} className="mb-6 last:mb-0">
                  <div className="flex items-start gap-3 mb-3">
                    <span
                      className={`w-9 h-9 rounded-full border-2 border-[color:var(--color-sticker-edge)] grid place-items-center font-display text-label shrink-0 [--icon-fill:transparent] ${
                        done ? 'bg-success text-white' : 'bg-action text-white'
                      }`}
                      aria-hidden="true"
                    >
                      {done ? <Icon name="check" size={20} /> : i + 1}
                    </span>
                    <p className="text-body tab:text-question font-extrabold text-ink pt-1">{step.prompt}</p>
                  </div>

                  <div className="space-y-2 tab:pl-12">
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
                          className={`w-full text-left rounded-control border-2 px-4 py-3 transition-[border-color,transform] duration-150 min-h-[52px] ${cls} ${
                            locked ? 'cursor-default' : 'hover:border-line-strong active:scale-[0.99]'
                          }`}
                        >
                          <span className="flex items-start gap-3">
                            <span className="w-7 h-7 shrink-0 rounded-full border-2 border-[color:var(--color-sticker-edge)] bg-card grid place-items-center text-caption font-extrabold text-ink">{positionLetter(pos)}</span>
                            <span className="text-body text-ink pt-0.5">{c.text}</span>
                          </span>
                          {showState && (
                            <span
                              className={`flex items-start gap-1.5 text-label mt-2 pl-10 [--icon-fill:transparent] ${
                                c.isCorrect ? 'text-ink' : 'text-retry'
                              }`}
                            >
                              <Icon name={c.isCorrect ? 'check' : 'replay'} size={18} className="shrink-0 mt-0.5" />
                              <span>{c.feedback}</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Per-step hint */}
                  {!done && (
                    <div className="mt-2 tab:pl-12">
                      <button
                        type="button"
                        onClick={() => setHintOpen((h) => ({ ...h, [i]: !h[i] }))}
                        aria-expanded={!!hintOpen[i]}
                        className="inline-flex items-center gap-1.5 text-action text-label font-extrabold min-h-[48px] [--icon-fill:transparent]"
                      >
                        {hintOpen[i] ? 'Hide hint' : <>Need a hint? <Icon name="hint" size={20} /></>}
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
          </Card>
        }
        footer={
          allDone ? (
            <ActionBar aria-label="Item buttons" className="tab:justify-end">
              <Button variant="secondary" onClick={onBack} className="flex-1 tab:flex-none tab:min-w-[180px]">
                Back to list
              </Button>
              {onNext && (
                <Button onClick={onNext} iconEnd="arrow-right" className="flex-1 tab:flex-none tab:min-w-[200px]">
                  Next item
                </Button>
              )}
            </ActionBar>
          ) : undefined
        }
        side={
          <div className="space-y-4">
            {!allDone ? (
              <div className="hidden min-[1180px]:block">
                <Note title="Sparky says" sparky="thinking" sparkySize={56}>
                  One step at a time. Each step opens when the one before it is done.
                </Note>
              </div>
            ) : null}

            {/* Solution / visual / explain — revealed once all steps are correct */}
            {allDone && (
              <div className="animate-slide-up space-y-4">
                {item.visual && (
                  <Card>
                    <p className="text-caption font-extrabold text-ink-muted mb-2">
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
                    <p className="flex items-start gap-1.5 text-label text-ink mt-2 [--icon-fill:transparent]">
                      <Icon name="check" size={18} className="shrink-0 mt-0.5" />
                      <span>Check: {item.check}</span>
                    </p>
                  )}
                </div>

                {item.explain && (
                  <InfoBox label="Why it works" icon="lightbulb">{item.explain}</InfoBox>
                )}
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}
