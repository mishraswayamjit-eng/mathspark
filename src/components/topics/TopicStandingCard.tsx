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
}: TopicStandingCardProps) {
  const step = nextStepFor(standing, watchFirst !== null);
  const watch = step.kind === 'watch' && watchFirst ? watchFirst : null;
  const tc = topicClasses(topicId);

  return (
    <Card as="section" pop pad="lg" aria-label="Where you are in this topic">
      <div className="flex items-start gap-4">
        <TopicSticker topic={topicId} size="lg" className="mt-1" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ui-chip">Grade {grade}</span>
            {extra ? <span className="ui-chip">Extra practice</span> : null}
          </div>
          {waiting ? (
            <div className="mt-3 h-6 w-4/5 rounded-full bg-soft motion-safe:animate-pulse" aria-hidden="true" />
          ) : standing ? (
            <div className="mt-3" data-testid="topic-standing">
              <MasteryDots pct={standing.pct} attempted={standing.attempted > 0} topic={topicId} />
              {/* The dots already say "Not started": no need to say it twice. */}
              {standing.attempted > 0 ? <p className="text-label text-ink-muted mt-1">{standingLine(standing)}</p> : null}
            </div>
          ) : null}
        </div>
      </div>

      {waiting ? (
        <div className="mt-5 h-[132px] rounded-control bg-soft motion-safe:animate-pulse" role="status">
          <span className="sr-only">Getting your progress ready</span>
        </div>
      ) : (
        <>
          {standing ? (
            <div className={`ui-meter h-3 mt-4 ${tc.scope}`} role="img" aria-label={`${standing.pct}% of the way`}>
              <div
                className="h-full bg-[repeating-linear-gradient(135deg,var(--t-deep)_0_3px,var(--t)_3px_6px)]"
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
      )}
    </Card>
  );
}
