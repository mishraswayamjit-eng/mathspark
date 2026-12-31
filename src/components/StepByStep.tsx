'use client';

import { useState } from 'react';
import KatexRenderer from './KatexRenderer';
import Button from '@/components/ui/Button';
import Highlight from '@/components/ui/Highlight';
import Icon from '@/components/ui/Icon';
import type { StepItem } from '@/types';

interface StepByStepProps {
  steps: StepItem[];
  /** Called when student clicks "Got it! Next Question →" after reading the solution. */
  onGotIt?: () => void;
  /** If provided, shows a "Practice Similar Question" button alongside Got it. */
  onPracticeSimilar?: () => void;
}

// The worked solution, shown only after the question is answered
// (practice.html "Answered right"): a header that opens it, then each step on
// its own row, "Step 1", "Step 2" …, with the maths of that step under the
// words. The maths is what changed at that step, so it sits on the mint
// highlighter ("what changed"), never in topic colour.
export default function StepByStep({ steps, onGotIt, onPracticeSimilar }: StepByStepProps) {
  const [open, setOpen] = useState(false);

  if (!steps || steps.length === 0) return null;

  return (
    <div className="rounded-card border-outline border-line-strong bg-card shadow-card overflow-hidden">
      {/* Toggle button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full min-h-[52px] flex items-center justify-between gap-3 px-4 py-2 bg-card text-ink font-display text-title hover:bg-soft transition-colors"
      >
        <span className="inline-flex items-center gap-2">
          <Icon name="book" size={24} tone="action" />
          Solved solution
        </span>
        <Icon
          name="chevron-down"
          size={22}
          tone="none"
          className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <ol className="list-none m-0 grid gap-2.5 border-t-2 border-line bg-soft p-3">
          {steps.map((step, i) => (
            <li
              key={step.step ?? i}
              className="grid gap-2 rounded-tile border-2 border-line bg-card px-3.5 py-3 animate-fade-in"
              style={{ animationDelay: `${Math.min(i * 80, 400)}ms`, animationFillMode: 'backwards' }}
            >
              <p className="text-caption font-extrabold text-ink-muted">Step {step.step ?? i + 1}</p>
              <p className="text-ink text-body leading-relaxed font-semibold [overflow-wrap:anywhere]">{step.text}</p>
              {/* The maths of this step: what changed, on the mint highlighter. */}
              {step.latex && (
                <div className="max-w-full overflow-x-auto px-2 py-1">
                  <Highlight tone="mint" className="inline-block text-ink">
                    <KatexRenderer latex={step.latex} displayMode className="inline-block" />
                  </Highlight>
                </div>
              )}
            </li>
          ))}

          {/* Action buttons */}
          {(onGotIt || onPracticeSimilar) && (
            <li
              className="grid gap-2 pt-1 animate-fade-in"
              style={{ animationDelay: `${Math.min(steps.length * 80, 400)}ms`, animationFillMode: 'backwards' }}
            >
              {onPracticeSimilar && (
                <Button variant="secondary" full icon="replay" onClick={onPracticeSimilar}>
                  Practise a similar question
                </Button>
              )}
              {onGotIt && (
                <Button full onClick={onGotIt}>
                  Got it! Next Question →
                </Button>
              )}
            </li>
          )}
        </ol>
      )}
    </div>
  );
}
