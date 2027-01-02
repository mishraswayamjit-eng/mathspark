'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  LEVEL_LABEL,
  MIXED_LABEL,
  PRACTICE_LEVELS,
  emptyLevelLine,
  levelIsEmpty,
  levelStorageKey,
  parseStoredLevel,
  type LevelCounts,
  type PracticeLevel,
} from '@/lib/practice/level';

// "Pick a level" on a topic page (src/lib/practice/level.ts): four choices beside
// Practise, "Mixed" first (the adaptive mix, today's practice, the default), then Easy,
// Medium and Hard. The choice changes every practice link on the page (the Practise row,
// the standing card, and each "Pick a chapter" row, so a chapter and a level combine):
// TopicRouteView adds `level=<level>` to the link it hands both looks. The server checks
// the level again.
//
// A level with no question in the topic (`counts`, from the server) is shown disabled,
// with one kind line under the picker saying so; arrow keys skip it.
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
  /** How many questions each level can serve here; null or absent: every level offered. */
  counts?: LevelCounts | null;
}

/** The line about levels with no question yet, or null when every level has some. */
export function emptyLevelsLine(counts: LevelCounts | null | undefined): string | null {
  const empty = PRACTICE_LEVELS.filter((l) => levelIsEmpty(counts, l));
  if (empty.length === 0) return null;
  if (empty.length === 1) return emptyLevelLine(empty[0]);
  const names = empty.map((l) => LEVEL_LABEL[l]);
  return `No ${names.slice(0, -1).join(', ')} or ${names[names.length - 1]} questions in this topic yet. Try another level.`;
}

export default function LevelPicker({ value, onChange, counts }: LevelPickerProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const open = (i: number) => !levelIsEmpty(counts, LEVEL_CHOICES[i]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = LEVEL_CHOICES.length;
    let step = 0;
    let to: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step = 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step = -1;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = count - 1;
    if (step !== 0) {
      to = index;
      for (let k = 0; k < count; k++) {
        to = (to + step + count) % count;
        if (open(to)) break;
      }
    } else if (to !== null && !open(to)) {
      // Home and End land on the nearest open choice (Mixed is always open).
      const dir = to === 0 ? 1 : -1;
      while (!open(to)) to += dir;
    }
    if (to === null) return;
    e.preventDefault();
    buttons.current[to]?.focus();
    onChange(LEVEL_CHOICES[to]);
  }

  const emptyLine = emptyLevelsLine(counts);

  return (
    <section aria-labelledby="pick-a-level-heading" data-testid="topic-level" className="scroll-mt-6">
      <h2 id="pick-a-level-heading" className="font-display text-title text-ink">Pick a level</h2>
      <div role="radiogroup" aria-labelledby="pick-a-level-heading" className="mt-2 grid grid-cols-4 gap-2">
        {LEVEL_CHOICES.map((choice, i) => {
          const on = choice === value;
          const empty = levelIsEmpty(counts, choice);
          return (
            <button
              key={choice ?? 'mixed'}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={empty || undefined}
              disabled={empty}
              title={empty && choice ? emptyLevelLine(choice) : undefined}
              tabIndex={on ? 0 : -1}
              data-testid="topic-level-choice"
              data-level={choice ?? 'mixed'}
              onClick={() => {
                if (!empty) onChange(choice);
              }}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`min-w-0 min-h-[48px] px-1 rounded-control text-label font-extrabold border-2 transition-colors ${
                on
                  ? 'bg-action text-white border-[color:var(--fill-outline)]'
                  : empty
                    ? 'bg-soft text-ink-muted border-line border-dashed cursor-not-allowed'
                    : 'bg-card text-ink border-line-strong hover:bg-soft'
              }`}
            >
              {levelChoiceLabel(choice)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-label text-ink-muted" data-testid="topic-level-line">{levelChoiceLine(value)}</p>
      {emptyLine ? (
        <p className="mt-1 text-label text-ink-muted" data-testid="topic-level-empty">{emptyLine}</p>
      ) : null}
    </section>
  );
}
