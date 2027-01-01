import type { ReactNode } from 'react';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import { type IconName } from '@/components/ui/Icon';
import PencilPath from '@/components/ui/PencilPath';
import Stamp from '@/components/ui/Stamp';
import StopMark from '@/components/ui/StopMark';
import { topicClasses, topicFamily } from '@/data/topicColors';
import { STOP_STATE_LABEL, type StopLink, type TopicStop } from '@/lib/learn/stops';

// The stops of a topic page, in order (src/lib/learn/stops.ts decides them and
// their state): each stop is a numbered node, its name, its state, and its rows.
//
// The end-to-end tests look for two groups by test id: "topic-group-watch" (the
// Watch and learn stop, whose heading contains "Watch") and "topic-group-do"
// (Practise it and Check it), whose first row is always Practise
// (data-testid="topic-practise"). Every other row keeps "topic-link-<kind>".
//
// From `tab` a short pencil line joins one stop's rows to the next stop's node,
// beside the rows rather than across them, so it never gets in the way of reading.
// It is pencil (drawn on once) after a stop that is done, a dotted trail otherwise.
//
// `chapters` ("Pick a chapter", Grade 5) goes in the Practise it stop, straight after
// the Practise row and before the stop's other rows, so the main action stays first.
// Without it the stop is drawn exactly as before (one list).

export interface TopicStopLink extends StopLink {
  icon: IconName;
}

interface TopicStopsProps {
  topicId: string;
  stops: TopicStop<TopicStopLink>[];
  /** The "Pick a chapter" section, when the topic offers chapters. */
  chapters?: ReactNode;
  /** A quiet line under the Watch and learn stop's rows (how many questions have an animated explanation). */
  watchNote?: ReactNode;
}

// The stop's numbered mark: the shared StopMark (done in the family colour, next, later).
function StopNode({ stop, topicId }: { stop: TopicStop<TopicStopLink>; topicId: string }) {
  return <StopMark number={stop.number} state={stop.state} family={topicFamily(topicId)} />;
}

/** The stop's state: a Done stamp, a Next pill or an Any time pill (both looks). */
export function StopState({ stop, topicId }: { stop: TopicStop<TopicStopLink>; topicId: string }) {
  if (stop.state === 'done') return <Stamp topic={topicId}>{STOP_STATE_LABEL.done}</Stamp>;
  if (stop.state === 'next') return <StatusPill label={STOP_STATE_LABEL.next} tone="action" />;
  return <StatusPill label={STOP_STATE_LABEL.later} />;
}

/**
 * One row of a stop, with the test ids the end-to-end tests look for: the Practise row
 * is `topic-practise`, every other row `topic-link-<kind>`. The first row of the next
 * stop is the one emphasised row. Both looks draw their rows with this.
 */
export function StopRow({
  stop,
  link,
  index,
  topicId,
}: {
  stop: TopicStop<TopicStopLink>;
  link: TopicStopLink;
  index: number;
  topicId: string;
}) {
  const tc = topicClasses(topicId);
  return (
    // The Practise row ends in its "Start" pill (or the go square): on a phone it keeps the
    // floating Ask Sparky button's lane clear (--shell-fab-lane, 0 where there is no
    // button; less the page's own 16px edge), so the button never sits on it.
    <li
      data-testid={link.kind === 'practise' ? 'topic-practise' : `topic-link-${link.kind}`}
      className={link.kind === 'practise' ? 'mr-[max(0px,calc(var(--shell-fab-lane,0px)_-_16px))]' : undefined}
    >
      <ListRow
        href={link.href}
        icon={link.icon}
        tileClass={tc.bgWash}
        title={link.title}
        sub={link.sub}
        // "Start" says Practise is ready; when the row already has the indigo go square it is not repeated.
        status={link.kind === 'practise' && !(stop.state === 'next' && index === 0) ? { label: 'Start', tone: 'action' } : undefined}
        pop={stop.state === 'next' && index === 0}
      />
    </li>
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
  /** The last stop has no line running on below it. */
  last: boolean;
  /** Drawn after the stop's first row, before the rest (the chapter list). */
  after?: ReactNode;
  /** Drawn under all the stop's rows. */
  foot?: ReactNode;
}) {
  const headingId = `stop-${stop.id}`;
  const row = (link: TopicStopLink, i: number) => <StopRow key={link.href} stop={stop} link={link} index={i} topicId={topicId} />;
  return (
    <section aria-labelledby={headingId} data-testid={testId} className="relative scroll-mt-6">
      {/* From `tab`: the route runs down the margin beside the rows, to the next stop. */}
      {!last ? (
        <span
          aria-hidden="true"
          className={`hidden tab:block absolute left-[23px] top-[60px] bottom-0 border-l-2 ${
            stop.state === 'done' ? 'border-line-strong' : 'border-dotted border-ink-muted/50'
          }`}
        />
      ) : null}
      <div className="flex items-center gap-3">
        <StopNode stop={stop} topicId={topicId} />
        <div className="flex-1 min-w-0">
          <p className="text-caption font-extrabold text-ink-muted">Stop {stop.number}</p>
          <h2 id={headingId} className="font-display text-heading text-ink">{stop.title}</h2>
        </div>
        <StopState stop={stop} topicId={topicId} />
      </div>
      <p className="text-label text-ink-muted mt-2 tab:pl-[60px]">{stop.line}</p>
      {after ? (
        <>
          <ul className="space-y-3 mt-3 tab:pl-[60px]">{stop.links.slice(0, 1).map(row)}</ul>
          <div className="mt-6 tab:pl-[60px]">{after}</div>
          {stop.links.length > 1 ? (
            <ul className="space-y-3 mt-6 tab:pl-[60px]">{stop.links.slice(1).map((link, i) => row(link, i + 1))}</ul>
          ) : null}
        </>
      ) : (
        <ul className="space-y-3 mt-3 tab:pl-[60px]">{stop.links.map(row)}</ul>
      )}
      {foot ? <div className="mt-3 tab:pl-[60px]">{foot}</div> : null}
    </section>
  );
}

/** The pencil line from one stop down to the next (from `tab`; decoration). */
function Joiner({ walked }: { walked: boolean }) {
  return (
    <div className="hidden tab:block h-14 pl-3" aria-hidden="true">
      <PencilPath
        viewBox="0 0 24 56"
        d="M12 0C3 14 21 34 12 56"
        done={walked ? 1 : 0}
        width={24}
        height={56}
        strokeWidth={3}
      />
    </div>
  );
}

export default function TopicStops({ topicId, stops, chapters, watchNote }: TopicStopsProps) {
  const watch = stops.find((s) => s.id === 'watch') || null;
  const rest = stops.filter((s) => s.id !== 'watch');

  return (
    <div className="space-y-8 tab:space-y-0">
      {watch ? (
        <>
          <StopSection stop={watch} topicId={topicId} testId="topic-group-watch" last={rest.length === 0} foot={watchNote} />
          <Joiner walked={watch.state === 'done'} />
        </>
      ) : null}
      <div data-testid="topic-group-do" className="space-y-8 tab:space-y-0">
        {rest.map((stop, i) => (
          <div key={stop.id}>
            <StopSection
              stop={stop}
              topicId={topicId}
              last={i === rest.length - 1}
              after={stop.id === 'practise' ? chapters : undefined}
            />
            {i < rest.length - 1 ? <Joiner walked={stop.state === 'done'} /> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
