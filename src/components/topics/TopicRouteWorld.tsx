import type { ReactNode } from 'react';
import Panes from '@/components/ui/Panes';
import Icon from '@/components/ui/Icon';
import StopMark from '@/components/ui/StopMark';
import { buildStops, type TopicStop } from '@/lib/learn/stops';
import TopicStandingCard from '@/components/topics/TopicStandingCard';
import { StopRow, StopState, type TopicStopLink } from '@/components/topics/TopicStops';
import ChapterPicker from '@/components/topics/ChapterPicker';
import { LivingNote, practiseExtras, type TopicRouteProps } from '@/components/topics/TopicRouteNotebook';
import { standingFor } from '@/components/topics/topicStanding';
import { topicFamily, topicFamilyClasses } from '@/data/topicColors';
import PlaceScene from '@/components/places/PlaceScene';
import { HerePin } from '@/components/learn/worldArt';

// The body of a topic page in the Adventure look (design/looks/world/topic.html, owner
// decision 10.3). Same data, same stops (src/lib/learn/stops.ts), same states, rows,
// words and test ids as TopicRouteNotebook; only the frame differs.
//
//   Phone: the standing card (the topic's place across its top, the sticker standing
//     on it), then the stops stacked: each an island node (the shared StopMark: the
//     next stop wears the gold "you are here" ring), its name and line, its state, and
//     its rows.
//   Tablet: the stops on the left, the standing card beside them, staying in view. A
//     dotted sea route in the family colour runs down the margin from stop to stop
//     (solid after a stop that is done).
//   From 1180px: above the stops, a sideways overview of the stops as islands on a sea
//     route, each a link to its stop below; the next one has the gold pin and label.
//
// "Pick a chapter" (Grade 5, exactly as Notebook: the same ChapterPicker, "All of
// <topic>" first, chapters with counts, the same test ids) sits in the Practise it stop
// after the Practise row, framed in a panel of the family's wash.
//
// Living Maths (Grade 5, exactly as Notebook): the same quiet line under the Watch and
// learn stop's rows, and the same marker on each chapter row, from `living`.
//
// Nothing is locked and nothing new is rewarded: a stop is next, done or any time,
// exactly as the Notebook page says.
//
// Pictures: the topic's place (src/components/places/PlaceScene.tsx), as a card top
// on the standing card and as a thumbnail island for each stop in the overview.

function Overview({ stops, topicId }: { stops: TopicStop<TopicStopLink>[]; topicId: string }) {
  return (
    <nav
      aria-label="Stops on this topic"
      data-testid="topic-route-overview"
      className="hidden min-[1180px]:block relative mb-8 overflow-hidden rounded-stage bg-strong-soft px-[18px] pt-4 pb-3"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M14 45 C 30 70, 40 20, 50 45 S 72 70, 86 45"
          fill="none"
          className="stroke-card"
          strokeWidth={3}
          strokeDasharray="2 9"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <ol
        className="relative grid gap-3"
        style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}
      >
        {stops.map((stop) => {
          const next = stop.state === 'next';
          return (
            <li key={stop.id} className="min-w-0">
              <a
                href={`#stop-${stop.id}`}
                aria-current={next ? 'step' : undefined}
                className="flex flex-col items-center gap-1 min-h-[48px] p-1 rounded-control text-center hover:bg-card/40"
              >
                <span className={`relative block w-[112px] h-[112px] max-w-full${next ? ' here-ring' : ''}`}>
                  <PlaceScene topic={topicId} variant="thumb" className="rounded-full" />
                  {next ? <HerePin className="absolute left-1/2 -top-1.5 -translate-x-1/2 w-[30px] h-[38px]" /> : null}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption lap:px-3 lap:text-label font-extrabold shadow-card [--icon-fill:transparent] ${
                    next ? 'bg-sparky text-ink' : 'bg-card text-ink'
                  }`}
                >
                  {stop.state === 'done' ? <Icon name="check" size={18} /> : null}
                  {stop.number} · {stop.title}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StopSection({
  stop,
  topicId,
  testId,
  last,
  after,
  foot,
}: {
  stop: TopicStop<TopicStopLink>;
  topicId: string;
  testId?: string;
  /** The last stop has no route running on below it. */
  last: boolean;
  /** Drawn after the stop's first row, before the rest (the chapter list). */
  after?: ReactNode;
  /** Drawn under all the stop's rows. */
  foot?: ReactNode;
}) {
  const headingId = `stop-${stop.id}`;
  const row = (link: TopicStopLink, i: number) => (
    <StopRow key={link.href} stop={stop} link={link} index={i} topicId={topicId} />
  );
  return (
    <section aria-labelledby={headingId} data-testid={testId} className="relative">
      {/* From `tab`: the sea route runs down the margin beside the rows to the next stop's node. */}
      {!last ? (
        <span
          aria-hidden="true"
          className={`hidden tab:block absolute left-[22px] top-[60px] -bottom-10 border-l-4 border-[color:var(--t)] ${
            stop.state === 'done' ? 'border-solid' : 'border-dotted'
          }`}
        />
      ) : null}
      <div className="flex items-start gap-3">
        <StopMark number={stop.number} state={stop.state} family={topicFamily(topicId)} />
        <div className="flex-1 min-w-0">
          <p className="text-caption font-extrabold text-ink-muted">Stop {stop.number}</p>
          <h2 id={headingId} className="font-display text-heading text-ink scroll-mt-24">{stop.title}</h2>
          <p className="text-label text-ink-muted">{stop.line}</p>
        </div>
        <span className="shrink-0 mt-1">
          <StopState stop={stop} topicId={topicId} />
        </span>
      </div>
      {after ? (
        <>
          <ul className="space-y-3 mt-3 tab:pl-[60px]">{stop.links.slice(0, 1).map(row)}</ul>
          <div className="mt-4 tab:ml-[60px] rounded-card bg-[color:var(--t-wash)] p-3 min-[1180px]:p-4">{after}</div>
          {stop.links.length > 1 ? (
            <ul className="space-y-3 mt-4 tab:pl-[60px]">{stop.links.slice(1).map((link, i) => row(link, i + 1))}</ul>
          ) : null}
        </>
      ) : (
        <ul className="space-y-3 mt-3 tab:pl-[60px]">{stop.links.map(row)}</ul>
      )}
      {foot ? <div className="mt-3 tab:pl-[60px]">{foot}</div> : null}
    </section>
  );
}

export default function TopicRouteWorld({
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
  const family = topicFamily(node.id);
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
  const watchStop = stops.find((s) => s.id === 'watch') || null;
  const rest = stops.filter((s) => s.id !== 'watch');
  const picker =
    chapters && chapters.length > 0 && topicName ? (
      <ChapterPicker
        topicId={node.id}
        topicName={topicName}
        practiceHref={practiceHref}
        chapters={chapters}
        animated={living ? living.chapters : null}
        levelGap={levelGap}
      />
    ) : undefined;

  return (
    <Panes
      main={
        <div className={topicFamilyClasses(family).scope}>
          <Overview stops={stops} topicId={node.id} />
          <div className="space-y-8 tab:space-y-10">
            {watchStop ? (
              <StopSection
                stop={watchStop}
                topicId={node.id}
                testId="topic-group-watch"
                last={rest.length === 0}
                foot={living && living.served > 0 ? <LivingNote served={living.served} /> : undefined}
              />
            ) : null}
            <div data-testid="topic-group-do" className="space-y-8 tab:space-y-10">
              {rest.map((stop, i) => (
                <StopSection
                  key={stop.id}
                  stop={stop}
                  topicId={node.id}
                  last={i === rest.length - 1}
                  after={stop.id === 'practise' ? practiseExtras({ levelPicker, timedSet, chapters: picker }) : undefined}
                />
              ))}
            </div>
          </div>
        </div>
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
            art={<PlaceScene topic={node.id} variant="card" />}
          />
        </div>
      }
      tab="minmax(0,1.5fr) minmax(0,1fr)"
      lap="minmax(0,1fr) 380px"
      phoneOrder={['side', 'main']}
    />
  );
}
