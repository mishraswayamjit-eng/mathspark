'use client';

import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import { QUEST_LINES } from '@/lib/adventure/lines';
import type { CompanionProps } from '@/components/practice/dressSlots';

// Sparky beside an Adventure quest: the tutor's last line (the same deterministic
// reactions as Notebook, announced the same way), a quiet standing line while the child
// thinks (a Challenge stone gets its own), and the way into the chat.

export default function QuestCompanion({ mood, caption, onAskSparky, quest }: CompanionProps) {
  const standing = quest.challenge && !quest.answered ? QUEST_LINES.challenge : QUEST_LINES.thinking;
  return (
    <>
      <div className="flex items-end gap-2" data-quest-companion="">
        <div className="flex-shrink-0" aria-hidden="true">
          <Sparky mood={mood} size={64} />
        </div>
        <div className="flex-1 min-w-0 bg-star-soft border-outline border-sparky-edge shadow-card rounded-[var(--practice-bubble-radius)] px-3.5 py-3 text-body font-bold text-ink leading-snug [overflow-wrap:anywhere]">
          <p aria-live="polite" className={caption ? '' : 'sr-only'}>
            {caption}
          </p>
          {!caption && <p>{standing}</p>}
        </div>
      </div>
      <Button variant="secondary" full icon="chat" onClick={onAskSparky}>
        Ask Sparky
      </Button>
    </>
  );
}
