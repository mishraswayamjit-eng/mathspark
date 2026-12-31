'use client';

import { useId, useRef, type KeyboardEvent } from 'react';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { LOOKS, LOOK_NAMES, type Look } from '@/lib/look/looks';
import LookPreview from '@/components/look/LookPreview';
import { CHOOSER_WORDS, LOOK_DESCRIPTIONS, radioKeyTarget, rovingTabIndex } from '@/components/look/lookChoice';
import { useLookPick } from '@/components/look/useLookPick';

// "Pick your look" (design/looks/world/chooser.html; plan sections 5, 9, 10, 11).
// The one chooser, used at sign-up, in the dialog from the Home note and from the
// Profile "Look" row.
//
// - Two large cards, Notebook and Adventure, each a real <button> with radio
//   semantics in a radio group (arrow keys move and choose, one Tab stop), at
//   least 48px, with a small live preview that never shows a maths answer.
// - Nothing is pre-selected until the child has picked (`fresh` at sign-up:
//   not even a choice already kept on this device). "Carry on" stays inactive
//   until a card is chosen.
// - Tapping a card switches the whole screen at once (useLook().setLook: no
//   reload, cross-fade, announced "Your look is now Adventure."). If the server
//   cannot keep it, the look goes back and a kind line shows.
//
// The caller decides whether to show it at all (useChooserAvailable()); with
// LOOK_CHOOSER off it is never rendered.

export interface LookChooserProps {
  /** Sign-up: ignore a choice already kept on this device (the new child picks too). */
  fresh?: boolean;
  /** "Pick your look" as h1 or h2 (default h2). */
  headingLevel?: 1 | 2;
  /** Id for the heading, so a dialog can name itself after it. */
  headingId?: string;
  /** Shows "Carry on" under the cards, inactive until a look is chosen. */
  onCarryOn?: () => void;
  className?: string;
}

export default function LookChooser({ fresh = false, headingLevel = 2, headingId, onCarryOn, className = '' }: LookChooserProps) {
  const autoId = useId();
  const titleId = headingId ?? `${autoId}-title`;
  const introId = `${autoId}-intro`;
  const { picked, pick, notKept } = useLookPick({ fresh });
  const cards = useRef<Array<HTMLButtonElement | null>>([]);
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const to = radioKeyTarget(e.key, index, LOOKS.length);
    if (to === null) return;
    e.preventDefault();
    cards.current[to]?.focus();
    void pick(LOOKS[to]);
  }

  return (
    <section aria-labelledby={titleId} className={`w-full ${className}`}>
      <div className="flex items-center gap-3.5 mb-5">
        <span aria-hidden="true" className="shrink-0">
          <Sparky mood="hello" size={72} />
        </span>
        <div className="min-w-0">
          <Heading id={titleId} className="font-display text-display text-ink leading-tight">
            {CHOOSER_WORDS.heading}
          </Heading>
          <p id={introId} className="mt-1 text-body text-ink-muted">
            {CHOOSER_WORDS.intro}
          </p>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-labelledby={titleId}
        aria-describedby={introId}
        className="grid grid-cols-1 gap-4 tab:grid-cols-2 tab:gap-[22px]"
      >
        {LOOKS.map((look, i) => (
          <LookCard
            key={look}
            look={look}
            checked={picked === look}
            tabIndex={rovingTabIndex(LOOKS, picked, look)}
            buttonRef={(el) => {
              cards.current[i] = el;
            }}
            onPick={() => void pick(look)}
            onKeyDown={(e) => onKeyDown(e, i)}
            idBase={`${autoId}-${look}`}
          />
        ))}
      </div>

      <p role="status" aria-live="polite" className={notKept ? 'mt-4 ui-hint text-label' : 'sr-only'}>
        {notKept ? CHOOSER_WORDS.notKept : ''}
      </p>

      {onCarryOn ? (
        <div className="mt-[22px] flex flex-col items-center gap-2.5 text-center">
          <Button onClick={onCarryOn} disabled={!picked} iconEnd="arrow-right" className="min-w-[260px]">
            {CHOOSER_WORDS.carryOn}
          </Button>
          {!picked ? <p className="text-label font-bold text-ink-muted">{CHOOSER_WORDS.pickFirst}</p> : null}
        </div>
      ) : null}
    </section>
  );
}

function LookCard({
  look,
  checked,
  tabIndex,
  buttonRef,
  onPick,
  onKeyDown,
  idBase,
}: {
  look: Look;
  checked: boolean;
  tabIndex: 0 | -1;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onPick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  idBase: string;
}) {
  const nameId = `${idBase}-name`;
  const descId = `${idBase}-desc`;
  return (
    <button
      ref={buttonRef}
      type="button"
      role="radio"
      aria-checked={checked}
      aria-labelledby={nameId}
      aria-describedby={descId}
      tabIndex={tabIndex}
      onClick={onPick}
      onKeyDown={onKeyDown}
      data-look-card={look}
      className={`relative block w-full min-h-[48px] rounded-stage bg-card p-3 pb-[18px] text-left transition-transform duration-150 motion-reduce:transition-none ${
        checked ? 'shadow-pop' : 'shadow-card hover:-translate-y-0.5 motion-reduce:hover:translate-y-0'
      }`}
    >
      {/* The outline on its own layer: a ring and a shadow token on one element can cancel out. */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-stage ${checked ? 'ring-4 ring-action' : 'ring-2 ring-line-strong'}`}
      />
      {checked ? (
        <span
          aria-hidden="true"
          className="absolute right-5 top-5 z-10 inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-action text-white text-label font-extrabold [--icon-fill:transparent]"
        >
          <Icon name="check" size={18} tone="none" />
          {CHOOSER_WORDS.chosen}
        </span>
      ) : null}
      <LookPreview look={look} />
      <span id={nameId} className="block mx-2 mt-3.5 mb-0.5 font-display text-heading text-ink leading-tight">
        {LOOK_NAMES[look]}
      </span>
      <span id={descId} className="block mx-2 text-body text-ink-muted">
        {LOOK_DESCRIPTIONS[look]}
      </span>
    </button>
  );
}
