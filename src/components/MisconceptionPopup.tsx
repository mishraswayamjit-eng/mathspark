'use client';

import KatexRenderer from './KatexRenderer';
import { cardClass } from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';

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
    <div className={cardClass({ className: 'space-y-3 animate-fade-in' })}>
      {/* Correct answer callout */}
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-full bg-success text-card border-2 border-[color:var(--fill-outline)] flex items-center justify-center text-label font-extrabold flex-shrink-0">
          {correctAnswer}
        </span>
        <span className="text-body font-bold text-ink min-w-0 max-w-full overflow-x-auto [overflow-wrap:anywhere]">
          {hasLatex(correctText) ? (
            <KatexRenderer latex={correctText} displayMode={false} />
          ) : (
            correctText
          )}
        </span>
      </div>

      {/* Misconception explanation */}
      <div className="note [--note-under:var(--color-card)]">
        <p className="text-caption font-extrabold mb-1 flex items-center gap-1.5">
          <Icon name="lightbulb" size={20} tone="hint" /> Common mistake
        </p>
        <p className="text-body text-ink font-semibold leading-snug max-w-full overflow-x-auto [overflow-wrap:anywhere]">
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
