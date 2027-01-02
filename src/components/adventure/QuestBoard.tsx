'use client';

import Sparky from '@/components/Sparky';
import type { BoardSlotProps } from '@/components/practice/dressSlots';
import { QuestContext } from './questContext';
import s from './adventure.module.css';

// Around the question card on an Adventure quest: it hands the quest's state to the
// story chips and answer stones inside the card (QuestContext), rings a Challenge stone
// in gold, and from `tab` has Sparky peeking over the card's top edge, cheering once on
// a right answer. Nothing here is interactive; the card inside is the page's own.

export default function QuestBoard({ quest, children }: BoardSlotProps) {
  const cheering = quest.answered && quest.settled && quest.firstRight;
  return (
    <QuestContext.Provider value={quest}>
      <div className="relative tab:pt-9" data-quest-board="" data-challenge={quest.challenge ? 'true' : undefined}>
        {/* Sparky peeks over the card (tablet and laptop; on a phone he is in the lines). */}
        <div className="hidden tab:block absolute right-8 top-0 z-0" aria-hidden="true">
          <span key={`${quest.index}-${cheering ? 'yes' : 'no'}`} className={`block ${cheering ? s.cheer : ''}`}>
            <Sparky mood={cheering ? 'cheering' : quest.answered ? 'kind' : 'thinking'} size={64} />
          </span>
        </div>
        <div className={`relative z-[1] ${quest.challenge ? 'rounded-stage ring-4 ring-sparky ring-offset-2 ring-offset-canvas' : ''}`}>
          {children}
        </div>
      </div>
    </QuestContext.Provider>
  );
}
