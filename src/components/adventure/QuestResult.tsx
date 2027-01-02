'use client';

import Sparky from '@/components/Sparky';
import { ResultPanel } from '@/components/practice/ResultPanels';
import { QUEST_HEADINGS, QUEST_LINES } from '@/lib/adventure/lines';
import type { ResultPanelProps } from '@/components/practice/dressSlots';
import { useQuest } from './questContext';
import { SparkMark } from './QuestArt';
import s from './adventure.module.css';

// The answer on an Adventure quest: the Notebook ResultPanel with everything under its
// line unchanged (the answer, the worked steps, "More help", the lesson, Ask Sparky),
// and a quest line on top: Sparky, the same praise or kind line, one story sentence,
// and the sparks a right first answer earned (the same XP the Notebook stamp shows;
// a second go never earns any).

export default function QuestResult(props: ResultPanelProps) {
  const quest = useQuest();
  const { view, praise, xpEarned } = props;
  const right = view.stage === 'right';
  const good = view.tone === 'good';
  const challengeCleared = right && quest.challenge;
  const heading = challengeCleared ? QUEST_HEADINGS.challengeCleared : right ? praise : view.line;
  const story = right
    ? challengeCleared ? QUEST_LINES.challengeRight : QUEST_LINES.right
    : good ? QUEST_LINES.secondGoRight : QUEST_LINES.learned;

  const lineSlot = (
    <div className="flex items-center gap-3" role="status" data-quest-line={right ? 'right' : good ? 'second-go' : 'learned'}>
      <div className={`flex-shrink-0 ${good ? s.cheer : ''}`} aria-hidden="true">
        <Sparky mood={good ? 'cheering' : 'kind'} size={challengeCleared ? 68 : 56} />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className={`font-display text-title tab:text-heading leading-tight ${good ? 'text-[color:var(--practice-line-good)]' : 'text-[color:var(--practice-line-retry)]'}`}>
          {heading}
        </h3>
        <p className="mt-0.5 text-label font-bold text-ink leading-snug">{story}</p>
      </div>
      {right && xpEarned > 0 && (
        <div className={`flex-shrink-0 inline-flex items-center gap-1 rounded-full border-2 border-sparky-edge bg-star-soft px-2.5 py-1 text-label font-extrabold text-star-ink ${s.pop}`}>
          <SparkMark size={18} />+{xpEarned} XP
        </div>
      )}
    </div>
  );

  return (
    <div className={s.rise}>
      <ResultPanel {...props} lineSlot={lineSlot} />
    </div>
  );
}
