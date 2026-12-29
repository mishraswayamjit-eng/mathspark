'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import Sparky from '@/components/Sparky';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';

// Shown on the day a streak milestone is reached. The child can put it away;
// that choice is remembered for the day in localStorage. Like the plan ticks,
// the page's inline restore script hides it before first paint on a full load
// and the layout effect below covers in-app navigation.

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function milestoneKey(): string {
  return `mathspark_milestone_${new Date().toDateString()}`;
}

export default function MilestoneCard({
  title,
  description,
  streak,
}: {
  title: string;
  description: string;
  streak: number;
}) {
  const [dismissed, setDismissed] = useState(false);

  useIsoLayoutEffect(() => {
    try {
      if (localStorage.getItem(milestoneKey()) === 'true') setDismissed(true);
    } catch {
      // Storage blocked: keep showing the card.
    }
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(milestoneKey(), 'true');
    } catch {
      // Storage blocked: hidden for this visit only.
    }
  }

  return (
    <div
      className="ui-card relative border-l-[10px] border-l-star pr-14"
      data-milestone
      hidden={dismissed}
      suppressHydrationWarning
    >
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          <Sparky mood="celebrating" size={48} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display text-title text-ink">{title}</p>
          <p className="flex items-start gap-1.5 text-label text-ink-muted">
            <Icon name="streak" size={20} tone="sparky" className="mt-0.5 text-ink" />
            <span>{`${streak} day streak · ${description}`}</span>
          </p>
        </div>
      </div>
      <div className="absolute top-1.5 right-1.5">
        <IconButton label="Hide this message" icon="close" onClick={dismiss} />
      </div>
    </div>
  );
}
