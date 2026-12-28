'use client';

import { useState } from 'react';
import KatexRenderer from './KatexRenderer';
import Button from '@/components/ui/Button';
import type { StepItem } from '@/types';

interface StepByStepProps {
  steps: StepItem[];
  /** Called when student clicks "Got it! Next Question →" after reading the solution. */
  onGotIt?: () => void;
  /** If provided, shows a "Practice Similar Question" button alongside Got it. */
  onPracticeSimilar?: () => void;
}

export default function StepByStep({ steps, onGotIt, onPracticeSimilar }: StepByStepProps) {
  const [open, setOpen] = useState(false);

  if (!steps || steps.length === 0) return null;

  return (
    <div className="rounded-card border-2 border-ink overflow-hidden bg-card">
      {/* Toggle button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full min-h-[48px] flex items-center justify-between px-4 py-2 bg-ink text-white font-display text-title"
      >
        <span><span aria-hidden="true">📖</span> Solved solution</span>
        <span
          className={`text-label transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          ▼
        </span>
      </button>

      {open && (
        <div className="bg-card">
          {steps.map((step, i) => (
            <div
              key={step.step ?? i}
              className={`px-4 py-3 flex gap-3 opacity-0 animate-fade-in ${
                i < steps.length - 1 ? 'border-b-2 border-soft' : ''
              }`}
              style={{ animationDelay: `${i * 120}ms`, animationFillMode: 'forwards' }}
            >
              {/* Step number circle */}
              <div className="w-7 h-7 rounded-full bg-soft text-ink flex items-center justify-center text-caption font-extrabold flex-shrink-0 mt-0.5">
                {step.step ?? i + 1}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-ink text-label leading-relaxed font-semibold [overflow-wrap:anywhere]">{step.text}</p>
                {/* LaTeX expression for this step (highlighted green — shows what changed) */}
                {step.latex && (
                  <div className="mt-2 p-3 bg-success-soft border-l-[6px] border-success rounded-note overflow-x-auto">
                    <KatexRenderer latex={step.latex} displayMode />
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Action buttons */}
          {(onGotIt || onPracticeSimilar) && (
            <div
              className="px-4 py-4 bg-soft border-t-2 border-line space-y-2 opacity-0 animate-fade-in"
              style={{ animationDelay: `${steps.length * 120}ms`, animationFillMode: 'forwards' }}
            >
              {onPracticeSimilar && (
                <Button variant="secondary" full onClick={onPracticeSimilar}>
                  <span aria-hidden="true">🔁</span> Practise a similar question
                </Button>
              )}
              {onGotIt && (
                <Button full onClick={onGotIt}>
                  Got it! Next Question →
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
