'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import Stamp from '@/components/ui/Stamp';
import { recordRecommendation } from '@/components/home/NextActionCard';
import { DAILY_CHALLENGE_HREF, DAILY_CHALLENGE_ICON } from '@/lib/student/thenList';
import type { ThenItem } from '@/lib/student/thenList';

// "Then": the few things to do after the "Next up" card, with the Daily
// Challenge always as the last row. The rows are worked out on the server
// (`buildThenList`). Which rows the child has opened today lives in
// localStorage (per device, per day), which the server cannot see. To avoid a
// visible swap:
//  - every "ticked" style hangs off the row's `data-done` attribute, and
//  - on a full page load a tiny inline script in the page (RESTORE_SCRIPT in
//    home/page.tsx) sets that attribute before first paint; on in-app
//    navigation the layout effect below does the same before the browser paints.
// `suppressHydrationWarning` marks the few spots that script may have touched.
//
// The rows are not `ListRow`s: a row here carries the tick and the `data-*`
// attributes the restore script looks for, which `ListRow` has no place for.
//
// Notebook look (home.html "Today's plan"): each row is its own white card with
// a hand-drawn tick box, the topic's sticker (or a drawn icon), the title and
// one line of why. A ticked row crosses its title out and shows a green tick.
// The Daily Challenge closes the list as a card of its own.

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function planKey(): string {
  return `mathspark_plan_done_${new Date().toDateString()}`;
}

function readDone(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(planKey()) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    // Unreadable or blocked storage: start with nothing ticked.
    return [];
  }
}

const ROW_CLASS =
  'group grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 min-h-[72px] px-3.5 py-2.5 ' +
  'bg-card border-2 border-line rounded-card hover:border-line-strong transition-[border-color,transform] duration-150 active:scale-[0.98]';

export default function ThenList({ items, dailyDone = false }: { items: ThenItem[]; dailyDone?: boolean }) {
  const [done, setDone] = useState<string[]>([]);

  useIsoLayoutEffect(() => {
    const saved = readDone();
    if (saved.length > 0) setDone(saved);
  }, []);

  // Opening a row ticks it. It only ever ticks: opening a finished row again
  // (to practise some more) must not take the tick away.
  const markDone = useCallback((id: string) => {
    setDone((prev) => {
      if (prev.indexOf(id) !== -1) return prev;
      const next = prev.concat(id);
      try {
        localStorage.setItem(planKey(), JSON.stringify(next));
      } catch {
        // Storage full or blocked: the tick still shows for this visit.
      }
      return next;
    });
  }, []);

  const doneCount = items.filter((item) => done.indexOf(item.id) !== -1).length;
  const allDone = items.length > 0 && doneCount >= items.length;

  return (
    <section aria-label="Then">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-display text-heading text-ink">Then</h2>
        {items.length > 0 && (
          <span className="text-label font-bold text-ink-muted" data-plan-count suppressHydrationWarning>
            {`${doneCount}/${items.length} done`}
          </span>
        )}
      </div>

      <p
        className="inline-flex [&[hidden]]:hidden items-center gap-1.5 text-success font-extrabold text-label mb-3"
        data-plan-alldone
        hidden={!allDone}
        suppressHydrationWarning
      >
        <Icon name="star" size={20} tone="star" />
        All done today!
      </p>

      <div className="flex flex-col gap-2.5">
        {items.map((item) => {
          const isDone = done.indexOf(item.id) !== -1;
          const record = item.record;
          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => {
                markDone(item.id);
                if (record) recordRecommendation('taken', record, 'home');
              }}
              data-plan-id={item.id}
              data-done={isDone ? 'true' : undefined}
              suppressHydrationWarning
              className={ROW_CLASS}
            >
              {/* The hand-drawn tick box. */}
              <span
                aria-hidden="true"
                className="w-7 h-7 shrink-0 grid place-items-center bg-card border-[2.5px] border-line-strong rounded-[7px_9px_6px_10px] -rotate-3 text-success [--icon-fill:transparent]"
              >
                <Icon name="check" size={22} className="hidden group-data-[done=true]:block" />
              </span>
              {item.topicId ? (
                <TopicSticker topic={item.topicId} size="sm" />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-11 h-11 shrink-0 grid place-items-center rounded-tile border-2 border-line bg-soft text-ink"
                >
                  <Icon name={item.icon} size={26} />
                </span>
              )}
              <span className="min-w-0">
                {/* The tick is a picture; this says it in words to a screen reader. */}
                <span className="sr-only hidden group-data-[done=true]:inline">Done: </span>
                <span className="block text-body font-extrabold text-ink leading-snug group-data-[done=true]:line-through group-data-[done=true]:decoration-2 group-data-[done=true]:text-ink-muted">
                  {item.title}
                </span>
                {item.reason || item.minutes > 0 ? (
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    {item.reason ? (
                      <span className="text-label font-bold text-ink-muted leading-snug">{item.reason}</span>
                    ) : null}
                    {item.minutes > 0 ? (
                      <span className="text-caption font-extrabold text-ink-muted bg-soft border-2 border-line rounded-full px-2 py-0.5 whitespace-nowrap">
                        {`${item.minutes} min`}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </span>
            </Link>
          );
        })}

        {/* Daily Challenge: always on offer, always last. It is not ticked: its own page keeps score. */}
        <Link
          href={DAILY_CHALLENGE_HREF}
          className="flex items-center gap-3.5 min-h-[72px] px-4 py-3 bg-action-soft border-2 border-line-strong rounded-card hover:bg-card transition-[background-color,transform] duration-150 active:scale-[0.98]"
        >
          <span
            aria-hidden="true"
            className="w-12 h-12 shrink-0 grid place-items-center rounded-tile border-2 border-line-strong bg-card text-ink"
          >
            <Icon name={DAILY_CHALLENGE_ICON} size={30} tone="star" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-display text-title text-ink leading-snug">Daily challenge</span>
            <span className="block text-label font-bold text-ink-muted leading-snug">
              {dailyDone ? 'Done for today. A fresh one comes tomorrow!' : '5 questions to build your streak'}
            </span>
          </span>
          {dailyDone ? (
            <Stamp tone="success" icon="check" className="shrink-0">Done</Stamp>
          ) : (
            <span className="shrink-0 inline-flex items-center gap-1 min-h-[44px] px-4 rounded-control border-2 border-line-strong bg-card shadow-hard-sm text-body font-extrabold text-ink [--icon-fill:transparent]">
              Play
              <Icon name="arrow-right" size={20} />
            </span>
          )}
        </Link>
      </div>
    </section>
  );
}
