'use client';

import { topicChipLabel } from '@/lib/questionDisplay';
import { topicClasses } from '@/data/topicColors';
import { CHALLENGE_LABEL, difficultyPathLabel, isChallenge } from '@/lib/adventure/path';
import type { QuestionChipsProps } from '@/components/practice/dressSlots';
import { useQuest } from './questContext';
import { PeakMark } from './QuestArt';

// The chips above an Adventure question: which step of the quest this is, the topic
// (unless the top names it), and the path in story words with the plain exam term
// ("Steady path · Medium"). A Hard question is a Challenge stone ("Challenge stone ·
// Hard"): a label only, same grading, same XP, same help.

export default function StoryChips({ question, hideTopicChip }: QuestionChipsProps) {
  const quest = useQuest();
  const topicLabel = topicChipLabel(question.subTopic);
  const topicCls = topicClasses(question.topicId || '');
  const challenge = isChallenge(question);
  const step = quest.reviewing && quest.review
    ? `Looking again ${quest.review.index + 1} of ${quest.review.total}`
    : `Step ${Math.min(quest.index + 1, quest.total)} of ${quest.total}`;

  return (
    <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
      <span className="inline-flex items-center flex-shrink-0 rounded-full bg-night px-2.5 py-1 text-caption font-extrabold text-card">
        {step}
      </span>
      {topicLabel && !hideTopicChip && (
        <span
          className={`inline-flex items-center min-w-0 max-w-full rounded-full px-2.5 py-1 text-caption font-extrabold ${topicCls.bgWash} ${topicCls.textDeep}`}
          title={question.subTopic}
        >
          <span className="truncate">{topicLabel}</span>
        </span>
      )}
      {challenge ? (
        <span
          className="inline-flex items-center gap-1.5 flex-shrink-0 rounded-full border-2 border-sparky-edge bg-sparky px-2.5 py-0.5 text-caption font-extrabold text-ink"
          data-quest-challenge=""
        >
          <PeakMark size={16} />
          {CHALLENGE_LABEL}
        </span>
      ) : (
        <span className="inline-flex items-center flex-shrink-0 rounded-full bg-soft px-2.5 py-1 text-caption font-extrabold text-ink">
          {difficultyPathLabel(question.difficulty)}
        </span>
      )}
    </div>
  );
}
