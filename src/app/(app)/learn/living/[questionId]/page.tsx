import type { Metadata } from 'next';
import { TOPIC_TREE } from '@/data/topicTree';
import { practiceUrlForNodeId } from '@/lib/brain/practiceUrl';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { WidePage } from '@/components/ui/PageColumn';
import { livingGradeOn, livingGrades } from '@/lib/living/fromLesson';
import { gradeOfNode } from '@/lib/living/grades';
import { findLivingLesson, livingLessonHref, nextLivingLesson } from '@/lib/living/showcase';
import LivingLesson from './LivingLesson';
import AskSparkyButton from '@/components/shell/AskSparkyButton';

/**
 * One Living Maths lesson, on its own address so the back button and the page
 * title are right. Only the lessons picked for the home (src/lib/living/showcase.ts)
 * open here; the lesson itself is loaded and played by the ordinary lesson player.
 */

interface LessonPageProps {
  params: { questionId: string };
  searchParams?: Record<string, string | string[] | undefined>;
}

function decoded(raw: string): string {
  try { return decodeURIComponent(raw); } catch { return raw; }
}

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value.length > 0 ? value[0] : '';
  return value || '';
}

function topicName(nodeId: string): string {
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    if (TOPIC_TREE[i].id === nodeId) return TOPIC_TREE[i].name;
  }
  return '';
}

export function generateMetadata({ params }: LessonPageProps): Metadata {
  const found = findLivingLesson(decoded(params.questionId));
  return { title: found ? `${found.lesson.title} · Living Maths` : 'Living Maths' };
}

export default function LivingLessonPage({ params, searchParams }: LessonPageProps) {
  // Only a lesson of a grade Living Maths is open to (LIVING_GRADES; LIVING_MATHS=off: none).
  const picked = findLivingLesson(decoded(params.questionId));
  const found = picked && livingGradeOn(gradeOfNode(picked.lesson.node)) ? picked : null;

  if (!found) {
    return (
      <div className="pb-24">
        <PageHeader title="Living Maths" backHref="/learn/living" backLabel="Back to Living Maths" />
        <div className="px-4 pt-8 tab:px-0 tab:pt-4">
          <EmptyState
            mood="thinking"
            title="We couldn't find that lesson"
            line="Let's pick one from the list instead."
            action={{ label: 'See the lessons', href: '/learn/living' }}
          />
        </div>
      </div>
    );
  }

  const { group, lesson } = found;
  // Opened from a topic page: the back arrow returns there, not to the list.
  const fromTopic = firstValue(searchParams ? searchParams.from : undefined) === 'topic';
  const backHref = fromTopic ? `/topic/${encodeURIComponent(lesson.node)}` : '/learn/living';
  const backLabel = fromTopic ? 'Back to the topic' : 'Back to Living Maths';
  const next = nextLivingLesson(lesson.questionId);

  return (
    <WidePage className="pb-6 tab:pb-8">
      <PageHeader
        title={lesson.title}
        subtitle={group.name}
        backHref={backHref}
        backLabel={backLabel}
        right={<AskSparkyButton compact onInk />}
      />
      {/* The lesson's stage: board and controls, with Sparky beside them from 1180px. */}
      <div className="px-3 pt-5 tab:px-0 tab:pt-1">
        <LivingLesson
          key={lesson.questionId}
          lesson={lesson}
          topicName={topicName(lesson.node)}
          practiceHref={practiceUrlForNodeId(lesson.node) || '/chapters'}
          next={next ? { href: livingLessonHref(next.questionId, fromTopic), title: next.title } : null}
          livingGrades={livingGrades()}
        />
      </div>
    </WidePage>
  );
}
