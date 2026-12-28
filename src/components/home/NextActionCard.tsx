'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { NextAction } from '@/lib/brain/nextAction';
import { ACTION_EMOJI } from '@/lib/student/thenList';
import { buttonClass } from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';

/**
 * "What to do next": the first action as one clear card. On the session-end
 * screen the next two follow as small rows; Home passes `primaryOnly` and shows
 * the rest in its own "Then" list (`ThenList`).
 *
 * It records that the first action was shown (once per mount) and that an
 * action was taken (on tap). Neither request is waited for, so a tap always
 * goes straight to where it points.
 */

export interface NextActionCardProps {
  actions: NextAction[];
  surface: 'home' | 'session_end';
  /** Show the first action alone, without the two small rows under it. */
  primaryOnly?: boolean;
}

const BUTTON_LABEL: Record<string, string> = {
  lesson: 'Start the lesson',
  hands_on: 'Start the lesson',
  explain: "Let's go",
  review: 'Start the review',
  flashcards: 'Open my cards',
  drill: 'Start the drill',
  strategy: 'Show me the trick',
  mock: 'Start the test',
  practice: "Let's go",
};

/** What a recommendation record needs to know about the action. */
export type RecordedAction = Pick<NextAction, 'actionType' | 'ruleId' | 'nodeId' | 'refId'>;

/** Tells the server an action was shown or taken. Never waited for, never throws. */
export function recordRecommendation(
  event: 'shown' | 'taken',
  action: RecordedAction,
  surface: 'home' | 'session_end',
): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  try {
    fetch('/api/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        surface,
        actionType: action.actionType,
        ruleId: action.ruleId,
        nodeId: action.nodeId,
        refId: action.refId,
      }),
      keepalive: true,
    }).catch(() => {
      // A record that did not arrive must never get in a child's way.
    });
  } catch {
    // Same: nothing to do.
  }
}

export default function NextActionCard({ actions, surface, primaryOnly = false }: NextActionCardProps) {
  const primary = actions.length > 0 ? actions[0] : null;
  const primaryId = primary ? primary.id : '';
  const shownFor = useRef<string | null>(null);

  // "Shown", once per mount for the first action.
  useEffect(() => {
    if (!primary || shownFor.current !== null) return;
    shownFor.current = primaryId;
    recordRecommendation('shown', primary, surface);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryId, surface]);

  if (!primary) return null;

  const others = primaryOnly ? [] : actions.slice(1, 3);

  return (
    <section className="w-full space-y-2" aria-label="What to do next">
      <div className={cardClass({ pop: true })}>
        <p className="text-caption text-ink-muted">Next up for you</p>
        <div className="flex items-start gap-3 mt-1">
          <span className="text-3xl shrink-0" aria-hidden="true">{ACTION_EMOJI[primary.actionType] || '⭐'}</span>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-title text-ink leading-tight">{primary.title}</h2>
            <p className="text-body text-ink-muted leading-snug mt-1">{primary.reason}</p>
            {typeof primary.minutes === 'number' && primary.minutes > 0 && (
              <p className="text-label text-ink-muted mt-1">
                <span aria-hidden="true">⏱ </span>About {primary.minutes} min
              </p>
            )}
          </div>
        </div>
        <Link
          href={primary.href}
          onClick={() => recordRecommendation('taken', primary, surface)}
          className={buttonClass({ full: true, className: 'mt-3' })}
        >
          {BUTTON_LABEL[primary.actionType] || "Let's go"} <span aria-hidden="true">→</span>
        </Link>
      </div>

      {others.map((a) => (
        <Link
          key={a.id}
          href={a.href}
          onClick={() => recordRecommendation('taken', a, surface)}
          className="min-h-[48px] flex items-center gap-3 bg-card border-2 border-line rounded-card px-4 py-2 hover:border-ink transition-colors"
        >
          <span className="text-xl shrink-0" aria-hidden="true">{ACTION_EMOJI[a.actionType] || '⭐'}</span>
          <span className="flex-1 min-w-0 text-body text-ink leading-snug">{a.title}</span>
          {typeof a.minutes === 'number' && a.minutes > 0 && (
            <span className="text-label text-ink-muted shrink-0">{a.minutes} min</span>
          )}
          <span className="text-ink-muted font-bold shrink-0" aria-hidden="true">→</span>
        </Link>
      ))}
    </section>
  );
}
