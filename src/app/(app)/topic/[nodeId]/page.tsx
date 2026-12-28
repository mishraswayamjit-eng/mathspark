import type { Metadata } from 'next';
import { TOPIC_TREE, type TopicNode } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import { isExtraTopic } from '@/components/topics/TopicList';
import TopicStandingCard from '@/components/topics/TopicStandingCard';
import { buildTopicGroups, practiceSummary, type TopicLink } from './topicContent';

// One page per topic: the home of everything for it.
//
//   top    where the child is in the topic (band and meter) and the one next step
//   Watch  Living Maths ("Watch it move"), the lesson, solved examples, stories
//   Do     Practise first, then hands-on, concept trainer, skill drill, flashcards, tricks
//
// The topic tree and the content map are static, so this is a server component.
// Only the child's own progress (the card at the top) arrives in the browser.

interface TopicPageProps {
  params: { nodeId: string };
  searchParams?: Record<string, string | string[] | undefined>;
}

function findNode(rawId: string): TopicNode | null {
  let id = rawId;
  try { id = decodeURIComponent(rawId); } catch { /* keep the raw id */ }
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    if (TOPIC_TREE[i].id === id) return TOPIC_TREE[i];
  }
  return null;
}

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value.length > 0 ? value[0] : '';
  return value || '';
}

export function generateMetadata({ params }: TopicPageProps): Metadata {
  const node = findNode(params.nodeId);
  return { title: node ? node.name : 'Topic' };
}

function LinkRows({ links }: { links: TopicLink[] }) {
  return (
    <>
      {links.map((link) => (
        <li key={link.href} data-testid={`topic-link-${link.kind}`}>
          <ListRow href={link.href} emoji={link.emoji} title={link.title} sub={link.sub} />
        </li>
      ))}
    </>
  );
}

export default function TopicPage({ params, searchParams }: TopicPageProps) {
  const node = findNode(params.nodeId);
  const fromLearn = firstValue(searchParams ? searchParams.from : undefined) === 'learn';
  const sample = firstValue(searchParams ? searchParams.sample : undefined) === 'true';
  const backHref = fromLearn ? '/learn' : '/chapters';
  const backLabel = fromLearn ? 'Back to Learn' : 'Back to the topics';

  if (!node) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Topic" backHref={backHref} backLabel={backLabel} />
        <div className="max-w-lg mx-auto px-4 pt-8">
          <EmptyState
            mood="thinking"
            title="We couldn't find that topic"
            line="Let's pick one from the list instead."
            action={{ label: 'See all topics', href: backHref }}
          />
        </div>
      </div>
    );
  }

  const basePracticeHref = practiceUrlForNode(node);
  const practiceHref = sample
    ? `${basePracticeHref}${basePracticeHref.indexOf('?') === -1 ? '?' : '&'}sample=true`
    : basePracticeHref;
  const groups = buildTopicGroups(node);
  const watchFirst = groups.watch.length > 0 ? { href: groups.watch[0].href, title: groups.watch[0].title } : null;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title={<><span aria-hidden="true">{node.emoji} </span>{node.name}</>}
        backHref={backHref}
        backLabel={backLabel}
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-6">
        <TopicStandingCard
          node={{ id: node.id, dbTopicId: node.dbTopicId, subTopicKey: node.subTopicKey }}
          grade={node.grade}
          extra={isExtraTopic(node)}
          practiceHref={practiceHref}
          practiceLine={practiceSummary(node)}
          watchFirst={watchFirst}
        />

        {groups.watch.length > 0 && (
          <section aria-labelledby="topic-watch" data-testid="topic-group-watch">
            <div id="topic-watch"><SectionTitle>Watch</SectionTitle></div>
            <ul className="space-y-3 mt-3">
              <LinkRows links={groups.watch} />
            </ul>
          </section>
        )}

        {/* Practise is always here and always first. */}
        <section aria-labelledby="topic-do" data-testid="topic-group-do">
          <div id="topic-do"><SectionTitle>Do</SectionTitle></div>
          <ul className="space-y-3 mt-3">
            <li data-testid="topic-practise">
              <ListRow
                href={practiceHref}
                emoji="⚡"
                tileClass="bg-star"
                title="Practise"
                sub={practiceSummary(node)}
                status={{ label: 'Start', tone: 'action' }}
              />
            </li>
            <LinkRows links={groups.do} />
          </ul>
        </section>
      </div>
    </div>
  );
}
