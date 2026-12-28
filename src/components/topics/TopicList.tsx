import { getTopicsForGrade, type TopicNode } from '@/data/topicTree';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import {
  bandTone,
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
// Each row says where the child is: a band ("Getting there"), a meter, and how
// many answers so far. The one topic to do next is the emphasised row. A row is
// the same height before and after the numbers arrive, so nothing moves.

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

interface TopicListProps {
  grade: number;
  from: TopicListOrigin;
  /**
   * The child's progress (see useTopicProgress), or null when it is not known
   * yet or belongs to another grade: the rows then show no band.
   */
  progress?: TopicProgressData | null;
  /** Carry "sample" access through to the topic page's practice link. */
  sample?: boolean;
}

function TopicRow({
  node,
  href,
  progress,
  next,
}: {
  node: TopicNode;
  href: string;
  progress: TopicProgressData | null;
  next: 'going' | 'start' | null;
}) {
  const standing = standingFor(node, progress);

  // The band sits in the help line, not at the end of the row: beside a long
  // topic name on a phone it would squeeze the name onto three lines.
  const sub = standing ? (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
      <StatusPill label={standing.band.label} tone={bandTone(standing.band.id)} />
      <span>
        {next ? (
          <span className="text-action font-extrabold">
            {next === 'going' ? 'Keep going' : 'Start here'}
            {standing.attempted > 0 ? ' · ' : ''}
          </span>
        ) : null}
        {/* The pill already says "Not started": no need to say it twice. */}
        {standing.attempted > 0 ? standingLine(standing) : null}
      </span>
    </span>
  ) : (
    // Holds the line's height until the numbers arrive.
    <span className="block mt-1 min-h-[26px]" aria-hidden="true">&nbsp;</span>
  );

  return (
    <ListRow
      href={href}
      emoji={node.emoji}
      title={node.name}
      sub={sub}
      progress={standing ? standing.pct : 0}
      pop={next !== null}
    />
  );
}

export default function TopicList({ grade, from, progress, sample }: TopicListProps) {
  const known = progress || null;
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

  const groups: { title: string; nodes: TopicNode[] }[] = [];
  if (exam.length > 0) groups.push({ title: 'Exam topics', nodes: exam });
  if (extra.length > 0) groups.push({ title: 'Extra practice', nodes: extra });

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.title}>
          <SectionTitle>{group.title}</SectionTitle>
          <ul className="space-y-3 mt-3">
            {group.nodes.map((node) => (
              <li key={node.id}>
                <TopicRow
                  node={node}
                  href={topicPageHref(node.id, from, sample)}
                  progress={known}
                  next={next && next.node.id === node.id ? next.kind : null}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
