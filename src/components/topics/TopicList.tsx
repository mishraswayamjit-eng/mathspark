import type { ReactNode } from 'react';
import { getTopicsForGrade, type TopicNode } from '@/data/topicTree';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import MasteryDots from '@/components/ui/MasteryDots';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';
import {
  pickNextTopic,
  standingFor,
  standingLine,
  type TopicProgressData,
} from '@/components/topics/topicStanding';

// ── The one topic list ───────────────────────────────────────────────────────
// Learn and Practise → By topic both render this, from the topic tree, so the
// two tabs can never show different topics. Every row opens that topic's page
// (/topic/<nodeId>), which holds what to watch and what to do for the topic.
//
// Notebook look (learn.html): the exam topics are grouped by topic family (each
// family's colour and sticker), one column on a phone and two from `tab`. Each
// row says where the child is: mastery dots and the band word, a meter, and how
// many answers so far. The one topic to do next is the emphasised (`pop`) row.
// A row is the same height before and after the numbers arrive, so nothing moves.
// The order is the topic tree's order within each family, and the families come
// in the order their first topic appears in the tree.

export type { TopicProgress } from '@/components/topics/topicStanding';

/** Which tab the list is shown on. The topic page uses it for its back arrow. */
export type TopicListOrigin = 'learn' | 'practice';

/** True for a topic that is extra practice, not part of the exam syllabus. */
export function isExtraTopic(node: TopicNode): boolean {
  return node.extra === true;
}

/**
 * The topics a child sees for a grade, in tree order. The whole-grade
 * past-paper pool (`…_ipm`) is not a topic: tests have their own screen.
 */
export function getListedTopics(grade: number): TopicNode[] {
  return getTopicsForGrade(grade).filter((n) => n.id.slice(-4) !== '_ipm');
}

/** The link to a topic's page. */
export function topicPageHref(nodeId: string, from: TopicListOrigin, sample?: boolean): string {
  const qp: string[] = [];
  if (from === 'learn') qp.push('from=learn');
  if (sample) qp.push('sample=true');
  return `/topic/${encodeURIComponent(nodeId)}${qp.length > 0 ? `?${qp.join('&')}` : ''}`;
}

/**
 * Why `progress` is null, when the page knows: `loading` while it is on its way (the
 * rows show the loading pulse in place of their dots and bar, never an empty bar that
 * reads as "nothing done"); `unavailable` when it could not be loaded even after the
 * retries (one quiet line above the list, rows without numbers or bars). Absent: the
 * rows show no band (progress for another grade, or a page that does not say).
 */
export type TopicProgressStatus = 'loading' | 'unavailable';

interface TopicListProps {
  grade: number;
  from: TopicListOrigin;
  /**
   * The child's progress (see useTopicProgress), or null when it is not known
   * yet or belongs to another grade: the rows then show no band.
   */
  progress?: TopicProgressData | null;
  /** Only read while `progress` is null: see TopicProgressStatus. */
  progressStatus?: TopicProgressStatus;
  /** Carry "sample" access through to the topic page's practice link. */
  sample?: boolean;
  /**
   * Draws a family's heading in place of the plain one (the Learn hub's look layout:
   * a band with the family's place). It must keep the family title as its words.
   * Absent: the family title with a colour dot.
   */
  familyHeading?: (family: TopicFamily) => ReactNode;
}

/** What a family is called above its topics. */
export const FAMILY_TITLE: Readonly<Record<TopicFamily, string>> = {
  number: 'Number',
  algebra: 'Algebra',
  parts: 'Parts and percentages',
  comparing: 'Comparing',
  shape: 'Shape and data',
};

/** Topics grouped by family, families in the order their first topic appears. */
export function groupByFamily(nodes: TopicNode[]): { family: TopicFamily; nodes: TopicNode[] }[] {
  const groups: { family: TopicFamily; nodes: TopicNode[] }[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const family = topicFamily(nodes[i].id);
    let group = groups.find((g) => g.family === family);
    if (!group) {
      group = { family, nodes: [] };
      groups.push(group);
    }
    group.nodes.push(nodes[i]);
  }
  return groups;
}

function TopicRow({
  node,
  href,
  progress,
  status,
  next,
}: {
  node: TopicNode;
  href: string;
  progress: TopicProgressData | null;
  status?: TopicProgressStatus;
  next: 'going' | 'start' | null;
}) {
  const standing = standingFor(node, progress);

  if (!standing && status) {
    // Loading: the pulse where the dots and the bar will be. Unavailable: just the
    // topic, no numbers and no bar (the list says why, once, above the rows).
    const sub = status === 'loading' ? (
      <span className="block" aria-hidden="true">
        <span className="block mt-1 h-[26px] w-32 max-w-full rounded-full bg-line motion-safe:animate-pulse" />
        <span className="block mt-1.5 h-3 rounded-full bg-line motion-safe:animate-pulse" />
      </span>
    ) : undefined;
    return <ListRow href={href} topic={node.id} title={node.name} sub={sub} pop={next !== null} />;
  }

  // The band sits in the help line, not at the end of the row: beside a long
  // topic name on a phone it would squeeze the name onto three lines.
  const sub = standing ? (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
      <MasteryDots pct={standing.pct} attempted={standing.attempted} topic={node.id} />
      {next ? (
        <span className="text-action font-extrabold">{next === 'going' ? 'Keep going' : 'Start here'}</span>
      ) : null}
      {/* The dots already say "Not started": no need to say it twice. */}
      {standing.attempted > 0 ? <span>{standingLine(standing)}</span> : null}
    </span>
  ) : (
    // Holds the line's height until the numbers arrive.
    <span className="block mt-1 min-h-[26px]" aria-hidden="true">&nbsp;</span>
  );

  return (
    <ListRow
      href={href}
      topic={node.id}
      title={node.name}
      sub={sub}
      progress={standing ? standing.pct : 0}
      pop={next !== null}
    />
  );
}

function Rows({
  nodes,
  from,
  sample,
  progress,
  status,
  next,
}: {
  nodes: TopicNode[];
  from: TopicListOrigin;
  sample?: boolean;
  progress: TopicProgressData | null;
  status?: TopicProgressStatus;
  next: { node: TopicNode; kind: 'going' | 'start' } | null;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 mt-3 tab:grid-cols-2 tab:gap-4">
      {nodes.map((node) => (
        <li key={node.id} className="min-w-0 flex">
          <TopicRow
            node={node}
            href={topicPageHref(node.id, from, sample)}
            progress={progress}
            status={status}
            next={next && next.node.id === node.id ? next.kind : null}
          />
        </li>
      ))}
    </ul>
  );
}

export default function TopicList({ grade, from, progress, progressStatus, sample, familyHeading }: TopicListProps) {
  const known = progress || null;
  const status = known ? undefined : progressStatus;
  const nodes = getListedTopics(grade);
  const exam: TopicNode[] = [];
  const extra: TopicNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    if (isExtraTopic(nodes[i])) extra.push(nodes[i]); else exam.push(nodes[i]);
  }

  if (nodes.length === 0) {
    return (
      <EmptyState
        title={`No topics here yet for Grade ${grade}`}
        line="More are on the way!"
      />
    );
  }

  // Every topic is open. The one to do next comes from the exam topics only
  // (extra practice is never "next"); see pickNextTopic for the rule.
  const next = pickNextTopic(exam, known);

  return (
    <div className="space-y-8" aria-busy={status === 'loading' ? true : undefined}>
      {status === 'unavailable' ? (
        <p className="text-label text-ink-muted" role="status" data-testid="topics-progress-later">
          Your progress will show here again soon. Every topic is ready for you.
        </p>
      ) : null}
      {exam.length > 0 ? (
        <section aria-labelledby="topics-exam">
          <div id="topics-exam"><SectionTitle>Exam topics</SectionTitle></div>
          <div className="space-y-6 mt-2">
            {groupByFamily(exam).map((group) => (
              <div key={group.family} className={topicFamilyClasses(group.family).scope}>
                {familyHeading ? (
                  familyHeading(group.family)
                ) : (
                  <h3 className="flex items-center gap-2 font-display text-title text-ink">
                    <span className={`w-3 h-3 rounded-full border-2 border-line-strong ${topicFamilyClasses(group.family).bg}`} aria-hidden="true" />
                    {FAMILY_TITLE[group.family]}
                  </h3>
                )}
                <Rows nodes={group.nodes} from={from} sample={sample} progress={known} status={status} next={next} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {extra.length > 0 ? (
        <section aria-labelledby="topics-extra">
          <div id="topics-extra"><SectionTitle>Extra practice</SectionTitle></div>
          <Rows nodes={extra} from={from} sample={sample} progress={known} status={status} next={next} />
        </section>
      ) : null}
    </div>
  );
}
