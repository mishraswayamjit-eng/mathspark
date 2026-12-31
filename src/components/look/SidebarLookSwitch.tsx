'use client';

import { useRef, type KeyboardEvent } from 'react';
import { LOOKS, LOOK_NAMES } from '@/lib/look/looks';
import { CHOOSER_WORDS, radioKeyTarget, rovingTabIndex } from '@/components/look/lookChoice';
import { useLookPick } from '@/components/look/useLookPick';

/**
 * The small look switch under the child's card in the laptop sidebar
 * (design/looks/world/chooser.html, "Laptop sidebar"): two segments on the
 * navigation surface, the chosen one lit gold. A radio group (arrow keys move
 * and choose), 48px targets, the dark-surface focus ring. Laptop only (`lap`),
 * unless `always` (the story page). Nothing at all while LOOK_CHOOSER is off.
 *
 * Mounted by BottomNav's rail foot, under the profile link, in the wide sidebar.
 */
export default function SidebarLookSwitch({ always = false }: { always?: boolean }) {
  const { picked, pick, notKept, available } = useLookPick();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  if (!available) return null;

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const to = radioKeyTarget(e.key, index, LOOKS.length);
    if (to === null) return;
    e.preventDefault();
    buttons.current[to]?.focus();
    void pick(LOOKS[to]);
  }

  return (
    <div className={`${always ? 'flex' : 'hidden lap:flex'} flex-col gap-1.5 [--focus-ring:var(--color-focus-ring-dark)]`}>
      <div role="radiogroup" aria-label={CHOOSER_WORDS.rowTitle} className="flex gap-1 p-1 rounded-control bg-card/10">
        {LOOKS.map((look, i) => {
          const on = picked === look;
          return (
            <button
              key={look}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={rovingTabIndex(LOOKS, picked, look)}
              onClick={() => void pick(look)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`flex-1 min-w-0 min-h-[48px] px-2 rounded-tile text-label font-extrabold transition-colors focus-visible:outline-focus-dark ${
                on ? 'bg-sparky text-ink' : 'text-white hover:bg-card/10'
              }`}
            >
              {LOOK_NAMES[look]}
            </button>
          );
        })}
      </div>
      <p role="status" aria-live="polite" className={notKept ? 'text-caption text-white/90' : 'sr-only'}>
        {notKept ? CHOOSER_WORDS.notKept : ''}
      </p>
    </div>
  );
}
