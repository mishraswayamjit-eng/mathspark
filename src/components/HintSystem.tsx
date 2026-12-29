'use client';

import React from 'react';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import KatexRenderer from './KatexRenderer';
import ReadAloudButton from './ReadAloudButton';
import { hintsToSpeech } from '@/lib/speech/mathToSpeech';

interface HintSystemProps {
  hint1: string;
  hint2: string;
  hint3: string;
  level: number;           // 0 = none shown, 1 = strategic, 2 = procedural, 3 = worked example
  onLevelUp: (next: number) => void;
  /** Authored narration for the three hints, in order, when the question has it. */
  spoken?: string[];
}

/** Returns true if a string contains LaTeX markup (backslash commands). */
function hasLatex(text: string): boolean {
  return text.includes('\\');
}

/** Renders text with KaTeX support when LaTeX markers are detected. */
function HintText({ text }: { text: string }) {
  if (hasLatex(text)) {
    return <KatexRenderer latex={text} displayMode={false} />;
  }
  return <>{text}</>;
}

const HintSystem = React.memo(function HintSystem({ hint1, hint2, hint3, level, onLevelUp, spoken }: HintSystemProps) {
  if (level === 0 || !hint1) return null;

  // Read exactly the hints that are on screen right now.
  const visibleHints = [hint1];
  const visibleSpoken = [spoken ? spoken[0] : ''];
  if (level >= 2 && hint2) { visibleHints.push(hint2); visibleSpoken.push(spoken ? spoken[1] : ''); }
  if (level >= 3 && hint3) { visibleHints.push(hint3); visibleSpoken.push(spoken ? spoken[2] : ''); }

  return (
    // The help note (practice.html): yellow with a dashed outline and the hint
    // bulb at the left. Each level adds one section; the button under them opens
    // the next level only when the child asks.
    <div className="ui-hint relative grid gap-3 pl-[52px] animate-card-pop">
      <Icon name="hint" size={30} tone="hint" className="absolute left-3 top-3 text-hint-ink" />

      {/* Level 1 — strategic hint (auto-shown after wrong answer) */}
      {level >= 1 && hint1 && (
        <div className="animate-fade-in">
          <div className="flex items-center gap-2 mb-1">
            <p className="flex-1 min-w-0 text-label font-extrabold">Hint</p>
            <ReadAloudButton text={hintsToSpeech(visibleHints, visibleSpoken)} label="the hint" />
          </div>
          <p className="text-body leading-relaxed font-bold [overflow-wrap:anywhere]">
            <HintText text={hint1} />
          </p>
        </div>
      )}

      {/* Level 2 — procedural hint */}
      {level >= 2 && hint2 && (
        <div className="border-t-2 border-dashed border-hint-ink/40 pt-3 animate-fade-in">
          <p className="text-label font-extrabold mb-1">Step hint</p>
          <p className="text-body leading-relaxed font-bold [overflow-wrap:anywhere]">
            <HintText text={hint2} />
          </p>
        </div>
      )}

      {/* Level 3 — worked example */}
      {level >= 3 && hint3 && (
        <div className="border-t-2 border-dashed border-hint-ink/40 pt-3 animate-fade-in">
          <p className="text-label font-extrabold mb-1">Worked example</p>
          <p className="text-body leading-relaxed font-bold [overflow-wrap:anywhere]">
            <HintText text={hint3} />
          </p>
        </div>
      )}

      {/* Progressive reveal buttons */}
      {level === 1 && hint2 && (
        <Button variant="reward" full icon="hint" onClick={() => onLevelUp(2)}>
          Need more help?
        </Button>
      )}
      {level === 2 && hint3 && (
        <Button variant="reward" full icon="lightbulb" onClick={() => onLevelUp(3)}>
          Show me how
        </Button>
      )}
    </div>
  );
});

export default HintSystem;
