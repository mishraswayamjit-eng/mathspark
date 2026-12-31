import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { TOPIC_TREE } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import LearnHubView from '@/components/learn/LearnHubView';
import TopicList, { isExtraTopic } from '@/components/topics/TopicList';
import TopicListSkeleton from '@/components/topics/TopicListSkeleton';
import TopicRouteView from '@/components/topics/TopicRouteView';
import { toProgressData, type TopicProgressData } from '@/components/topics/topicStanding';
import { buildTopicGroups, practiceSummary } from '../../topic/[nodeId]/topicContent';
import { chapterCounts, type ChapterQuestion } from '@/lib/chapters';
import { chapterChoicesFrom, type ChapterChoice } from '@/lib/chapters/offer';

/**
 * Story page for the Learn hub, the topic page and the topic list, with fixed
 * sample progress, so the three layouts can be looked at without a database or
 * a signed-in child. Closed in production unless unlocked (the /dev layout).
 *
 *   /dev/learn-story                         Learn hub, Grade 5, sample progress
 *   /dev/learn-story?view=learn&grade=4      another grade (no bands: sample is Grade 5)
 *   /dev/learn-story?view=loading            the Learn placeholder
 *   /dev/learn-story?view=topic&node=gr5_fractions&a=12&m=0.6
 *                                            a topic page; a = answers, m = mastery 0 to 1,
 *                                            wait=1 for the placeholder
 *   /dev/learn-story?view=chapters           the topic list as Practise → By topic shows it
 *
 * A topic page shows "Pick a chapter" with counts from the bank JSON (data/bank, read
 * here on the server; the real page counts the database). Try gr5_fractions (5
 * chapters), gr5_divisibility (2), gr5_triangles (1: no section) and gr4_fractions
 * (Grade 4: no section in this release).
 *
 * Both looks: the hub and the topic body are the look layouts LearnHubView and
 * TopicRouteView, which draw the child's look. To see Adventure here, run the dev
 * server with LOOK_CHOOSER=on and choose Adventure at /dev/look-story (or set the
 * ms_look cookie to `world`). Its pictures are the placeholders in
 * src/components/learn/worldArt.tsx until the place scenes are wired in.
 */

/** The bank's questions for one grade, read once (developer page only). */
const bankCache = new Map<number, ChapterQuestion[]>();
function bankRows(grade: number): ChapterQuestion[] {
  const hit = bankCache.get(grade);
  if (hit) return hit;
  const rows: ChapterQuestion[] = [];
  try {
    const dir = path.join(process.cwd(), 'data', 'bank', `grade${grade}`);
    for (const file of readdirSync(dir)) {
      if (file.endsWith('.json')) rows.push(...(JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as ChapterQuestion[]));
    }
  } catch {
    // No bank on this machine: the topic story simply shows no chapter list.
  }
  bankCache.set(grade, rows);
  return rows;
}

function storyChapters(nodeId: string, grade: number): ChapterChoice[] | null {
  return chapterChoicesFrom(nodeId, chapterCounts(nodeId, bankRows(grade)));
}

const SAMPLE: TopicProgressData = toProgressData({
  topics: [],
  nodeTopics: [
    { id: 'gr5_placevalue', attempted: 30, mastery: 0.95 },
    { id: 'gr5_operations1', attempted: 22, mastery: 0.8 },
    { id: 'gr5_operations2', attempted: 18, mastery: 0.62 },
    { id: 'gr5_divisibility', attempted: 9, mastery: 0.35 },
    { id: 'gr5_integers', attempted: 4, mastery: 0.55 },
    { id: 'gr5_fractions', attempted: 12, mastery: 0.58 },
    { id: 'gr5_equations', attempted: 20, mastery: 0.78 },
    { id: 'gr5_angles', attempted: 15, mastery: 0.92 },
  ],
});

interface StoryProps {
  searchParams?: Record<string, string | string[] | undefined>;
}

function param(sp: StoryProps['searchParams'], key: string): string {
  const v = sp ? sp[key] : undefined;
  return Array.isArray(v) ? v[0] || '' : v || '';
}

function StoryNav() {
  const links: Array<[string, string]> = [
    ['/dev/learn-story', 'Learn'],
    ['/dev/learn-story?view=loading', 'Learn loading'],
    ['/dev/learn-story?view=topic&node=gr5_fractions&a=0&m=0', 'Topic: new'],
    ['/dev/learn-story?view=topic&node=gr5_fractions&a=12&m=0.6', 'Topic: under way'],
    ['/dev/learn-story?view=topic&node=gr5_angles&a=15&m=0.95', 'Topic: mastered'],
    ['/dev/learn-story?view=topic&node=gr4_fractions&a=0&m=0&wait=1', 'Topic: waiting'],
    ['/dev/learn-story?view=topic&node=gr5_divisibility&a=9&m=0.35', 'Topic: 2 chapters'],
    ['/dev/learn-story?view=topic&node=gr5_triangles&a=0&m=0', 'Topic: 1 chapter'],
    ['/dev/learn-story?view=chapters', 'Chapters list'],
  ];
  return (
    <nav aria-label="Stories" className="px-4 pt-3 flex flex-wrap gap-2">
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="ui-chip min-h-[48px]">
          {label}
        </Link>
      ))}
    </nav>
  );
}

export default function LearnStoryPage({ searchParams }: StoryProps) {
  const view = param(searchParams, 'view') || 'learn';

  if (view === 'topic') {
    const id = param(searchParams, 'node') || 'gr5_fractions';
    const node = TOPIC_TREE.find((n) => n.id === id) || TOPIC_TREE[0];
    const attempted = Number(param(searchParams, 'a') || '12');
    const mastery = Number(param(searchParams, 'm') || '0.6');
    const waiting = param(searchParams, 'wait') === '1';
    const progress = waiting
      ? null
      : node.subTopicKey
        ? toProgressData({ nodeTopics: [{ id: node.id, attempted, mastery }] })
        : toProgressData({
            topics: [{ id: node.dbTopicId, mastery: '', attempted, correct: Math.round(attempted * mastery) }],
          });
    const groups = buildTopicGroups(node);
    return (
      <>
        <StoryNav />
        <WidePage className="max-w-[1240px] min-h-screen pb-24 tab:pb-12">
          <PageHeader title={node.name} backHref="/dev/learn-story" backLabel="Back to Learn" />
          <div className="px-4 pt-5 tab:pt-1">
            <TopicRouteView
              node={{ id: node.id, dbTopicId: node.dbTopicId, subTopicKey: node.subTopicKey }}
              grade={node.grade}
              extra={isExtraTopic(node)}
              watch={groups.watch}
              doLinks={groups.do}
              practiceHref={practiceUrlForNode(node)}
              practiceLine={practiceSummary(node)}
              progress={progress}
              settled={!waiting}
              topicName={node.name}
              chapters={storyChapters(node.id, node.grade)}
            />
          </div>
        </WidePage>
      </>
    );
  }

  if (view === 'chapters') {
    return (
      <>
        <StoryNav />
        <WidePage className="max-w-[1240px] min-h-screen pb-24 tab:pb-12">
          <PageHeader title="Pick a topic to practise" subtitle="Grade 5" backHref="/dev/learn-story" backLabel="Back to Practise" />
          <div className="px-4 pt-5 tab:pt-1 space-y-6">
            <TopicList grade={5} from="practice" progress={SAMPLE} />
            <TopicListSkeleton />
          </div>
        </WidePage>
      </>
    );
  }

  const grade = Number(param(searchParams, 'grade') || '5');
  return (
    <>
      <StoryNav />
      {view === 'loading' ? (
        <LearnHubView grade={null} progress={null} />
      ) : (
        <LearnHubView grade={grade} progress={grade === 5 ? SAMPLE : null} />
      )}
    </>
  );
}
