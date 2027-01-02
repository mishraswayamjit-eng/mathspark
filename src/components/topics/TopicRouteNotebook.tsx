import type { ReactNode } from 'react';
import Panes from '@/components/ui/Panes';
import { buildStops } from '@/lib/learn/stops';
import TopicStandingCard from '@/components/topics/TopicStandingCard';
import TopicStops, { type TopicStopLink } from '@/components/topics/TopicStops';
import ChapterPicker from '@/components/topics/ChapterPicker';
import Icon from '@/components/ui/Icon';
import { withCommas } from '@/lib/livingHub';
import type { ChapterChoice } from '@/lib/chapters/offer';
import type { TimedSetOffer } from '@/lib/timedSet';
import type { TopicLevelCounts } from '@/lib/practice/level';
import { standingFor, type StandingNode, type TopicProgressData } from '@/components/topics/topicStanding';

// The body of a topic page in the Notebook look, as a page of the notebook (learn.html).
// TopicRouteView picks this or TopicRouteWorld by the child's look.
//
//   Phone: the standing card (sticker, mastery dots, the one next step), then
//     the stops stacked.
//   Tablet and laptop: the stops on the left, the standing card beside them on
//     the right, staying in view while the stops scroll.
//
// No hooks: TopicPageBody hands it the child's progress, and the dev story page
// (/dev/learn-story) hands it sample progress.
//
// "Pick a chapter" (Grade 5): in the Practise it stop, after the Practise row. Absent
// when `chapters` is null (another grade, one chapter, or the counts did not load).
//
// Living Maths (Grade 5): when `living` is given, one quiet line under the Watch and
// learn stop says how many of the topic's questions have an animated explanation, and
// each chapter row says how many of its own do. Absent for other grades and when
// Living Maths is switched off (the server passes null).

export interface TopicRouteProps {
  node: StandingNode;
  grade: number;
  extra: boolean;
  /** The page's "Watch" links and "Do" links (src/app/(app)/topic/[nodeId]/topicContent.ts). */
  watch: TopicStopLink[];
  doLinks: TopicStopLink[];
  practiceHref: string;
  practiceLine: string;
  progress: TopicProgressData | null;
  /** True once the server has answered about the child's progress. */
  settled: boolean;
  /** The topic's name, for the chapter list's "All of …" row. */
  topicName?: string;
  /** The chapters a child may pick, with their question counts; null or absent: no section. */
  chapters?: ChapterChoice[] | null;
  /** Questions with an animated explanation, in the topic and per chapter id; null or absent: none shown. */
  living?: TopicLivingCounts | null;
  /** "Pick a level" (LevelPicker), drawn after the Practise row, before any chapter list. */
  levelPicker?: ReactNode;
  /** The server's offer of a timed set on this topic (src/lib/timedSet.ts); null or absent: none. */
  timedSetOffer?: TimedSetOffer | null;
  /** "Timed set" (TimedSetEntry), drawn after the level picker, before any chapter list. */
  timedSet?: ReactNode;
  /** How many questions each level can serve (topic and chapters); null or absent: every level offered. */
  levels?: TopicLevelCounts | null;
  /** The picked level and the chapters with none of it (TopicRouteView works it out). */
  levelGap?: { name: string; chapters: readonly string[] } | null;
}

/**
 * The Practise stop's extras after its first row: the level picker, the timed set, then
 * the chapter list (both looks).
 */
export function practiseExtras({
  levelPicker,
  timedSet,
  chapters,
}: {
  levelPicker?: ReactNode;
  timedSet?: ReactNode;
  chapters?: ReactNode;
}): ReactNode {
  if (!levelPicker && !timedSet && !chapters) return undefined;
  return (
    <div className="space-y-6">
      {levelPicker}
      {timedSet}
      {chapters}
    </div>
  );
}

export interface TopicLivingCounts {
  served: number;
  chapters: Record<string, number>;
}

/** The Watch and learn stop's quiet line about animated explanations (both looks draw it). */
export function LivingNote({ served }: { served: number }) {
  return (
    <p className="flex items-start gap-2 text-label text-ink-muted" data-testid="topic-living-count">
      <Icon name="sparkle" size={20} className="shrink-0 mt-0.5" />
      <span>
        {served === 1 ? '1 question in this topic has' : `${withCommas(served)} questions in this topic have`} an animated
        explanation. When you practise, tap <span className="font-bold">Explain it to me</span> to watch one.
      </span>
    </p>
  );
}

export default function TopicRouteNotebook({
  node,
  grade,
  extra,
  watch,
  doLinks,
  practiceHref,
  practiceLine,
  progress,
  settled,
  topicName,
  chapters,
  living,
  levelPicker,
  timedSet,
  levelGap,
}: TopicRouteProps) {
  const standing = standingFor(node, progress);
  const waiting = !standing && !settled;
  const stops = buildStops<TopicStopLink>({
    watch,
    do: doLinks,
    practice: { kind: 'practise', href: practiceHref, title: 'Practise', sub: practiceLine, icon: 'practise' },
    standing,
    pending: waiting,
  });
  const watchFirst = watch.length > 0 ? { href: watch[0].href, title: watch[0].title } : null;

  return (
    <Panes
      main={
        <TopicStops
          topicId={node.id}
          stops={stops}
          chapters={practiseExtras({
            levelPicker,
            timedSet,
            chapters:
              chapters && chapters.length > 0 && topicName ? (
                <ChapterPicker
                  topicId={node.id}
                  topicName={topicName}
                  practiceHref={practiceHref}
                  chapters={chapters}
                  animated={living ? living.chapters : null}
                  levelGap={levelGap}
                />
              ) : undefined,
          })}
          watchNote={living && living.served > 0 ? <LivingNote served={living.served} /> : undefined}
        />
      }
      side={
        <div className="tab:sticky tab:top-6">
          <TopicStandingCard
            topicId={node.id}
            grade={grade}
            extra={extra}
            standing={standing}
            waiting={waiting}
            practiceHref={practiceHref}
            practiceLine={practiceLine}
            watchFirst={watchFirst}
          />
        </div>
      }
      tab="minmax(0,1.5fr) minmax(0,1fr)"
      lap="minmax(0,1fr) 380px"
      phoneOrder={['side', 'main']}
    />
  );
}
