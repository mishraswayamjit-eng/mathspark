'use client';

import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { StatusPill } from '@/components/ui/ListRow';
import { useTopicProgress } from '@/components/topics/useTopicProgress';
import {
  bandTone,
  nextStepFor,
  standingFor,
  standingLine,
  type StandingNode,
} from '@/components/topics/topicStanding';

// The top of a topic page: where the child is in this topic (band and meter)
// and the one thing to do next. The numbers are the child's own, so they arrive
// in the browser; the card keeps its height while they do.

export interface TopicStandingCardProps {
  node: StandingNode;
  grade: number;
  extra: boolean;
  /** Where "practise" goes for this topic. */
  practiceHref: string;
  /** What the practice is, in one line. */
  practiceLine: string;
  /** The first thing to watch for this topic, when it has one. */
  watchFirst: { href: string; title: string } | null;
}

export default function TopicStandingCard({ node, grade, extra, practiceHref, practiceLine, watchFirst }: TopicStandingCardProps) {
  const { progress, settled } = useTopicProgress();
  const standing = standingFor(node, progress);
  const waiting = !standing && !settled;
  const step = nextStepFor(standing, watchFirst !== null);
  const watch = step.kind === 'watch' && watchFirst ? watchFirst : null;

  return (
    <Card as="section" pop aria-label="Where you are in this topic">
      <div className="flex flex-wrap items-center gap-2">
        <span className="ui-chip">Grade {grade}</span>
        {extra ? <span className="ui-chip">Extra practice</span> : null}
      </div>

      {waiting ? (
        <div className="mt-3 h-[150px] rounded-control bg-soft animate-pulse" role="status">
          <span className="sr-only">Getting your progress ready</span>
        </div>
      ) : (
        <>
          {standing ? (
            <div className="mt-3" data-testid="topic-standing">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill label={standing.band.label} tone={bandTone(standing.band.id)} />
                <span className="text-label text-ink-muted">{standingLine(standing)}</span>
              </div>
              <div className="ui-meter h-3 mt-2" role="img" aria-label={`${standing.pct}% of the way`}>
                <div className={`h-full ${standing.band.bar}`} style={{ width: `${standing.pct}%` }} />
              </div>
            </div>
          ) : null}

          <p className="font-display text-title text-ink mt-4">{step.heading}</p>
          <p className="text-label text-ink-muted mt-1">{watch ? watch.title : practiceLine}</p>
          <div className="mt-3" data-testid="topic-next-step">
            <Button href={watch ? watch.href : practiceHref} full>
              {step.button} <span aria-hidden="true">→</span>
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
