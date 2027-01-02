import type { Metadata } from 'next';
import { TOPIC_TREE, type TopicNode } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import EmptyState from '@/components/ui/EmptyState';
import { isExtraTopic } from '@/components/topics/TopicList';
import TopicPageBody from '@/components/topics/TopicPageBody';
import { chapterChoicesForNode } from '@/lib/chapters/counts';
import { levelCountsFor } from '@/lib/practice/levelCounts';
import { livingForTopic } from '@/lib/livingAvailability';
import { buildTopicGroups, practiceSummary } from './topicContent';
import { isPastPapersEnabled } from '@/lib/pastPapers';
import { timedSetOfferFor } from '@/lib/timedSetPaper';
import { chaptersOfferedFor } from '@/lib/chapters/offer';

// One page per topic: the home of everything for it, laid out as a page of the
// notebook (design/looks/notebook/learn.html).
//
//   head   the topic's sticker, where the child is (mastery dots) and the one next step
//   stops  Watch and learn → Practise it → Check it (src/lib/learn/stops.ts), each
//          with its rows: Living Maths, the lesson, examples, stories; Practise
//          first, then hands-on, the concept trainer and tricks; the skill drill
//          and flashcards
//
// The topic tree and the content map are static, so this is a server component.
// Only the child's own progress arrives in the browser (TopicPageBody).
//
//   chapters  "Pick a chapter" (Grade 5 only, CHAPTER_GRADES in src/lib/chapters/offer.ts):
//          per-chapter question counts from one light read per topic, cached in server
//          memory (src/lib/chapters/counts.ts). Absent for other grades or on a failed read.
//   living  how many of the topic's questions (and of each chapter's) have an animated
//          explanation (src/lib/livingAvailability.ts: counted ahead, no read here). Only
//          for the grades in LIVING_GRADES (default 5); null when Living Maths is switched off.
//   timedSet  "Timed set" (src/lib/timedSet.ts): offered when the topic has ten eligible
//          Medium/Hard questions (Grade 5 exam chapters), from one light read per topic,
//          cached in server memory (src/lib/timedSetPaper.ts). Not in sample mode.
//   levels  how many questions each level ("Pick a level") can serve, for the topic and each
//          chapter (src/lib/practice/levelCounts.ts: the pool a pinned level draws from, with
//          the source switches applied). An empty level is shown disabled. Null on a failed read.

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

export default async function TopicPage({ params, searchParams }: TopicPageProps) {
  const node = findNode(params.nodeId);
  const fromLearn = firstValue(searchParams ? searchParams.from : undefined) === 'learn';
  const sample = firstValue(searchParams ? searchParams.sample : undefined) === 'true';
  const backHref = fromLearn ? '/learn' : '/chapters';
  const backLabel = fromLearn ? 'Back to Learn' : 'Back to the topics';

  if (!node) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Topic" backHref={backHref} backLabel={backLabel} />
        <div className="px-4 pt-8">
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
  const [chapters, timedSetOffer, levels] = await Promise.all([
    chapterChoicesForNode(node.id),
    sample ? Promise.resolve(null) : timedSetOfferFor(node.id),
    levelCountsFor(node.dbTopicId, node.subTopicKey ?? '', chaptersOfferedFor(node.id).length > 0),
  ]);
  const living = livingForTopic(node.id);

  return (
    <WidePage className="max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageHeader title={node.name} backHref={backHref} backLabel={backLabel} />
      <div className="px-4 pt-5 tab:pt-1">
        <TopicPageBody
          node={{ id: node.id, dbTopicId: node.dbTopicId, subTopicKey: node.subTopicKey }}
          grade={node.grade}
          extra={isExtraTopic(node)}
          watch={groups.watch}
          doLinks={groups.do}
          practiceHref={practiceHref}
          practiceLine={practiceSummary(node, isPastPapersEnabled())}
          topicName={node.name}
          chapters={chapters}
          levels={levels}
          living={living ? { served: living.served, chapters: living.chapters } : null}
          timedSetOffer={timedSetOffer}
        />
      </div>
    </WidePage>
  );
}
