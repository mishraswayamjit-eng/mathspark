'use client';

import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import { HintNote } from '@/components/practice/ResultPanels';
import { QUEST_HEADINGS, QUEST_LINES } from '@/lib/adventure/lines';
import type { RetryNudgeProps } from '@/components/practice/dressSlots';
import { Lantern } from './QuestArt';
import s from './adventure.module.css';

// A first miss on an Adventure quest: "Sparky lights a lantern". Exactly the help ladder
// of RetryNudge, dressed: the same kind line (from helpLadder), the same first hint (on
// a phone only: from `tab` the working pane shows it, as in Notebook), the same one more
// go, the same way to be shown. Nothing is lost: no hearts, no score taken away.

export default function LanternNudge({ question, line, firstPick, onShowMe }: RetryNudgeProps) {
  return (
    <div className={`bg-card border-outline border-line-strong rounded-card p-4 tab:p-5 grid gap-3 ${s.rise}`} role="status" data-quest-lantern="">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0" aria-hidden="true">
          <Sparky mood="kind" size={52} />
        </div>
        <p className="flex-1 min-w-0 font-display text-title tab:text-heading text-ink leading-snug">{line}</p>
      </div>

      <div className="bg-hint rounded-tile border-2 border-hint-ink/30 p-3 grid gap-2">
        <p className="flex items-center gap-2 text-label font-extrabold text-hint-ink">
          <Lantern size={30} />
          {QUEST_HEADINGS.lantern}
        </p>
        <p className="text-label font-bold text-hint-ink leading-snug">{QUEST_LINES.lantern}</p>
        {/* The first hint, on a phone only (the working pane has it from `tab`). */}
        {question.hint1 ? <div className="tab:hidden"><HintNote text={question.hint1} /></div> : null}
        {question.hint1 ? (
          <p className="hidden tab:block text-label font-bold text-hint-ink">The hint is in your working pane.</p>
        ) : null}
      </div>

      <p className="text-body font-extrabold text-ink leading-snug">
        Try again: tap a different answer.
        {firstPick ? <span className="sr-only"> You chose {firstPick} first.</span> : null}
      </p>

      <Button variant="secondary" full onClick={onShowMe}>
        Show me the way
      </Button>
    </div>
  );
}
