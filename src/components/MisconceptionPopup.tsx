'use client';

import KatexRenderer from './KatexRenderer';
import { cardClass } from '@/components/ui/Card';

interface MisconceptionPopupProps {
  /** The misconception text for the selected wrong answer. */
  text: string;
  /** The correct answer letter (A/B/C/D) to display. */
  correctAnswer: string;
  /** The text of the correct option. */
  correctText: string;
}

/** Returns true if a string contains LaTeX markup (backslash commands). */
function hasLatex(text: string): boolean {
  return text.includes('\\');
}

/**
 * MisconceptionPopup — Explains why the chosen wrong answer is wrong.
 * Shown after a student selects an incorrect option.
 * Reusable across practice, daily challenge, exam review, etc.
 */
export default function MisconceptionPopup({
  text,
  correctAnswer,
  correctText,
}: MisconceptionPopupProps) {
  if (!text) return null;

  return (
    <div className={cardClass({ className: 'space-y-2 animate-fade-in' })}>
      {/* Correct answer callout */}
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-full bg-success text-white flex items-center justify-center text-caption font-extrabold flex-shrink-0">
          {correctAnswer}
        </span>
        <span className="text-label font-bold text-ink">
          {hasLatex(correctText) ? (
            <KatexRenderer latex={correctText} displayMode={false} />
          ) : (
            correctText
          )}
        </span>
      </div>

      {/* Misconception explanation */}
      <div>
        <p className="text-caption text-ink-muted mb-1">
          <span aria-hidden="true">💡</span> Common mistake
        </p>
        <p className="text-label text-ink font-semibold leading-snug">
          {hasLatex(text) ? (
            <KatexRenderer latex={text} displayMode={false} />
          ) : (
            text
          )}
        </p>
      </div>
    </div>
  );
}
