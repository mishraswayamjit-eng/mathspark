'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { cardClass } from '@/components/ui/Card';
import { recordRecommendation } from '@/components/home/NextActionCard';
import { DAILY_CHALLENGE_HREF } from '@/lib/student/thenList';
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

const ROW_CLASS = 'group flex items-center gap-3 py-2 min-h-[64px] border-t-2 border-line';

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
    <section className={cardClass({ className: 'pb-2' })} aria-label="Then">
      <div className="flex items-center justify-between gap-3 pb-2">
        <h2 className="font-display text-heading text-ink">Then</h2>
        {items.length > 0 && (
          <span className="text-caption text-ink-muted" data-plan-count suppressHydrationWarning>
            {`${doneCount}/${items.length} done`}
          </span>
        )}
      </div>

      <p
        className="text-success font-extrabold text-label pb-2"
        data-plan-alldone
        hidden={!allDone}
        suppressHydrationWarning
      >
        <span aria-hidden="true">🌟 </span>All done today!
      </p>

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
            className={`${ROW_CLASS} data-[done=true]:opacity-60`}
          >
            <span className="w-7 h-7 rounded-full border-2 border-line shrink-0 flex items-center justify-center text-caption text-white group-data-[done=true]:bg-success group-data-[done=true]:border-success">
              <span className="hidden group-data-[done=true]:inline" aria-hidden="true">✓</span>
            </span>
            {/* The tick is a picture; this says it in words to a screen reader. */}
            <span className="sr-only hidden group-data-[done=true]:inline">Done: </span>
            <span className="text-2xl shrink-0" aria-hidden="true">{item.emoji}</span>
            <span className="flex-1 min-w-0">
              <span className="block text-body font-extrabold text-ink leading-snug group-data-[done=true]:line-through">
                {item.title}
              </span>
              {item.reason ? (
                <span className="block text-label text-ink-muted truncate">{item.reason}</span>
              ) : null}
            </span>
            {item.minutes > 0 && (
              <span className="text-caption text-ink-muted bg-soft border-2 border-line rounded-full px-2 py-0.5 shrink-0">
                {`${item.minutes} min`}
              </span>
            )}
          </Link>
        );
      })}

      {/* Daily Challenge: always on offer, always last. It is not ticked: its own page keeps score. */}
      <Link href={DAILY_CHALLENGE_HREF} className={ROW_CLASS}>
        <span className="w-7 shrink-0 text-center text-2xl" aria-hidden="true">🎯</span>
        <span className="flex-1 min-w-0">
          <span className="block text-body font-extrabold text-ink leading-snug">Daily challenge</span>
          <span className="block text-label text-ink-muted truncate">
            {dailyDone ? 'Done for today. A fresh one comes tomorrow!' : '5 questions to build your streak'}
          </span>
        </span>
        {dailyDone ? (
          <span className="shrink-0 inline-flex items-center rounded-full border-2 border-success bg-success-soft text-success px-2.5 py-0.5 text-caption">
            <span aria-hidden="true">✓&nbsp;</span>Done
          </span>
        ) : (
          <span className="text-action font-extrabold text-label shrink-0">
            Play <span aria-hidden="true">→</span>
          </span>
        )}
      </Link>
    </section>
  );
}
