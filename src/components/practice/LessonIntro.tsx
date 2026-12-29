'use client';

import { useEffect, useRef } from 'react';
import Sparky from '@/components/Sparky';
import Button, { buttonClass } from '@/components/ui/Button';
import Icon, { type IconName } from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import { WidePage } from '@/components/ui/PageColumn';

/** How ready the child feels for this topic, before the first question. */
export type Confidence = 'low' | 'medium' | 'high';

interface LessonIntroProps {
  topicName: string;
  /** The topic's id (database or topic-tree node id): gives its sticker. */
  topic: string;
  questionCount: number;
  onStart: () => void;
  /**
   * When provided, the intro asks "Could you solve these?" and waits for an
   * answer instead of auto-starting. The answer only nudges the difficulty of
   * the first few questions; it is never graded.
   */
  onConfidence?: (confidence: Confidence) => void;
}

const CONFIDENCE_CHOICES: Array<{ value: Confidence; label: string; icon: IconName }> = [
  { value: 'low',    label: 'Not yet', icon: 'book' },
  { value: 'medium', label: 'Maybe',   icon: 'target' },
  { value: 'high',   label: 'Yes!',    icon: 'rocket' },
];

export default function LessonIntro({ topicName, topic, questionCount, onStart, onConfidence }: LessonIntroProps) {
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;
  const asksConfidence = Boolean(onConfidence);

  // Auto-start after 3s if user doesn't tap (not while a confidence question is waiting)
  useEffect(() => {
    if (asksConfidence) return;
    const t = setTimeout(() => onStartRef.current(), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <WidePage className="min-h-[80vh] flex items-center justify-center px-4 py-8 tab:px-0">
      <div className="ui-card ui-card-pop w-full max-w-[600px] p-6 tab:p-10 flex flex-col items-center gap-5 text-center animate-fade-in">
        <div className="flex items-end gap-4">
          <div className="animate-sparky-bounce">
            <Sparky mood="hello" size={80} />
          </div>
          <div className="animate-pop-in">
            <TopicSticker topic={topic} size="lg" tilt="right" />
          </div>
        </div>

        <h1 className="font-display text-heading tab:text-display text-ink [overflow-wrap:anywhere]">
          {topicName}
        </h1>

        <p className="text-label font-bold text-ink-muted">
          {questionCount} questions · Earn up to {questionCount * 20} XP
        </p>

        {onConfidence ? (
          <div className="w-full max-w-sm mt-1 space-y-3">
            <p className="font-display text-title text-ink">Could you solve these right now?</p>
            <div className="grid grid-cols-3 gap-2.5">
              {CONFIDENCE_CHOICES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => { onConfidence(c.value); onStart(); }}
                  className={buttonClass({ variant: 'secondary', className: 'min-h-[80px] flex-col !gap-1 !px-1 !text-label' })}
                >
                  <Icon name={c.icon} size={30} tone="action" />
                  {c.label}
                </button>
              ))}
            </div>
            <p className="text-caption font-bold text-ink-muted">
              Any answer is fine. It just helps Sparky pick your first questions.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-xs mt-1">
            <Button full onClick={onStart}>
              Start
            </Button>
          </div>
        )}
      </div>
    </WidePage>
  );
}
