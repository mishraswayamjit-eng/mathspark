import type { ReactNode } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import TopicSticker from '@/components/ui/TopicSticker';
import MasteryDots from '@/components/ui/MasteryDots';
import { topicClasses } from '@/data/topicColors';
import {
  nextStepFor,
  standingLine,
  type TopicStanding,
} from '@/components/topics/topicStanding';

// The head of a topic page: the topic's sticker, where the child is in it
// (mastery dots and how many answers) and the one thing to do next. The numbers
// are the child's own, so they arrive in the browser (TopicPageBody loads them
// once and hands them here and to the stops); the card keeps its height while
// they do. No hooks of its own, so the dev story page can show it with sample numbers.
//
// `art` (the topic route's look layout): a picture across the top of the card with
// the sticker standing on its lower edge, and everything else below it. Same words,
// same test ids, same button. Without it the sticker sits beside the chips.

export interface TopicStandingCardProps {
  /** The topic-tree node id: its sticker and family colour. */
  topicId: string;
  grade: number;
  extra: boolean;
  /** Where the child stands, or null when it is not known. */
  standing: TopicStanding | null;
  /** True while the child's progress is still arriving. */
  waiting: boolean;
  /** Where "practise" goes for this topic. */
  practiceHref: string;
  /** What the practice is, in one line. */
  practiceLine: string;
  /** The first thing to watch for this topic, when it has one. */
  watchFirst: { href: string; title: string } | null;
  /** A decorative picture across the top of the card (aria-hidden; fills a 132px band). */
  art?: ReactNode;
}

export default function TopicStandingCard({
  topicId,
  grade,
  extra,
  standing,
  waiting,
  practiceHref,
  practiceLine,
  watchFirst,
  art,
}: TopicStandingCardProps) {
  const step = nextStepFor(standing, watchFirst !== null);
  const watch = step.kind === 'watch' && watchFirst ? watchFirst : null;
  const tc = topicClasses(topicId);

  const chips = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="ui-chip">Grade {grade}</span>
      {extra ? <span className="ui-chip">Extra practice</span> : null}
    </div>
  );

  const where = waiting ? (
    <div className="mt-3 h-6 w-4/5 rounded-full bg-soft motion-safe:animate-pulse" aria-hidden="true" />
  ) : standing ? (
    <div className="mt-3" data-testid="topic-standing">
      <MasteryDots pct={standing.pct} attempted={standing.attempted} topic={topicId} />
      {/* The dots already say "Not started": no need to say it twice. */}
      {standing.attempted > 0 ? <p className="text-label text-ink-muted mt-1">{standingLine(standing)}</p> : null}
    </div>
  ) : null;

  const next = waiting ? (
    <div className="mt-5 h-[132px] rounded-control bg-soft motion-safe:animate-pulse" role="status">
      <span className="sr-only">Getting your progress ready</span>
    </div>
  ) : (
    <>
      {standing ? (
        <div className={`ui-meter h-3 mt-4 ${tc.scope}`} role="img" aria-label={`${standing.pct}% of the way`}>
          <div
            className="h-full ui-hatch"
            style={{ width: `${standing.pct}%` }}
          />
        </div>
      ) : null}

      <p className="font-display text-title text-ink mt-5">{step.heading}</p>
      <p className="text-label text-ink-muted mt-1">{watch ? watch.title : practiceLine}</p>
      <div className="mt-4" data-testid="topic-next-step">
        <Button href={watch ? watch.href : practiceHref} full iconEnd="arrow-right">
          {step.button}
        </Button>
      </div>
    </>
  );

  if (art !== undefined && art !== null) {
    return (
      <Card as="section" pop pad="none" className="overflow-hidden" aria-label="Where you are in this topic">
        <div className="relative h-[132px]" aria-hidden="true">
          {art}
          <TopicSticker topic={topicId} size="lg" tilt="none" className="absolute left-5 -bottom-[30px]" />
        </div>
        <div className="px-6 pb-6 pt-[46px]">
          {chips}
          {where}
          {next}
        </div>
      </Card>
    );
  }

  return (
    <Card as="section" pop pad="lg" aria-label="Where you are in this topic">
      <div className="flex items-start gap-4">
        <TopicSticker topic={topicId} size="lg" className="mt-1" />
        <div className="flex-1 min-w-0">
          {chips}
          {where}
        </div>
      </div>

      {next}
    </Card>
  );
}
