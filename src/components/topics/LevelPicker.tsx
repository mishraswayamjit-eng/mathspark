'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  LEVEL_LABEL,
  MIXED_LABEL,
  PRACTICE_LEVELS,
  levelStorageKey,
  parseStoredLevel,
  type PracticeLevel,
} from '@/lib/practice/level';

// "Pick a level" on a topic page (src/lib/practice/level.ts): four choices beside
// Practise, "Mixed" first (the adaptive mix, today's practice, the default), then Easy,
// Medium and Hard. The choice changes every practice link on the page (the Practise row,
// the standing card, and each "Pick a chapter" row, so a chapter and a level combine):
// TopicRouteView adds `level=<level>` to the link it hands both looks. The server checks
// the level again.
//
// A radio group: arrow keys move and choose, 48px targets, tokens only, no look named.
// The choice is remembered on this device for this child (localStorage), never in the
// database.

/** One choice of the picker: null is Mixed. */
export type LevelChoice = PracticeLevel | null;

/** The picker's four choices, in order. */
export const LEVEL_CHOICES: readonly LevelChoice[] = [null, ...PRACTICE_LEVELS];

/** What the child reads for a choice. */
export function levelChoiceLabel(choice: LevelChoice): string {
  return choice ? LEVEL_LABEL[choice] : MIXED_LABEL;
}

/** The one line under the picker, for the current choice. */
export function levelChoiceLine(choice: LevelChoice): string {
  if (!choice) return 'Mixed starts where you are and moves up as you get them right.';
  return `Only ${LEVEL_LABEL[choice]} questions, as many as you like.`;
}

function readStudentId(): string | null {
  try {
    return localStorage.getItem('mathspark_student_id');
  } catch {
    return null;
  }
}

/**
 * The child's level choice on this device: Mixed until the remembered one is read
 * (after the first paint, so the server and the first client paint agree).
 */
export function useLevelChoice(): [LevelChoice, (choice: LevelChoice) => void] {
  const [choice, setChoice] = useState<LevelChoice>(null);
  useEffect(() => {
    try {
      setChoice(parseStoredLevel(localStorage.getItem(levelStorageKey(readStudentId()))));
    } catch {
      // Storage unavailable: Mixed, as before.
    }
  }, []);
  const choose = (next: LevelChoice) => {
    setChoice(next);
    rememberLevelChoice(next);
  };
  return [choice, choose];
}

/** Remembers a choice for this child on this device (Mixed clears it). */
export function rememberLevelChoice(choice: LevelChoice): void {
  try {
    const key = levelStorageKey(readStudentId());
    if (choice) localStorage.setItem(key, choice);
    else localStorage.removeItem(key);
  } catch {
    // Storage unavailable: the choice still holds for this visit.
  }
}

export interface LevelPickerProps {
  value: LevelChoice;
  onChange: (choice: LevelChoice) => void;
}

export default function LevelPicker({ value, onChange }: LevelPickerProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = LEVEL_CHOICES.length;
    let to: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (index + 1) % count;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (index - 1 + count) % count;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = count - 1;
    if (to === null) return;
    e.preventDefault();
    buttons.current[to]?.focus();
    onChange(LEVEL_CHOICES[to]);
  }

  return (
    <section aria-labelledby="pick-a-level-heading" data-testid="topic-level" className="scroll-mt-6">
      <h2 id="pick-a-level-heading" className="font-display text-title text-ink">Pick a level</h2>
      <div role="radiogroup" aria-labelledby="pick-a-level-heading" className="mt-2 grid grid-cols-4 gap-2">
        {LEVEL_CHOICES.map((choice, i) => {
          const on = choice === value;
          return (
            <button
              key={choice ?? 'mixed'}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-testid="topic-level-choice"
              data-level={choice ?? 'mixed'}
              onClick={() => onChange(choice)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`min-w-0 min-h-[48px] px-1 rounded-control text-label font-extrabold border-2 transition-colors ${
                on
                  ? 'bg-action text-white border-[color:var(--fill-outline)]'
                  : 'bg-card text-ink border-line-strong hover:bg-soft'
              }`}
            >
              {levelChoiceLabel(choice)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-label text-ink-muted" data-testid="topic-level-line">{levelChoiceLine(value)}</p>
    </section>
  );
}
