import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Card, { cardClass } from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import Highlight from '@/components/ui/Highlight';
import MasteryDots from '@/components/ui/MasteryDots';
import SectionTitle from '@/components/ui/SectionTitle';
import { MASTERY_BANDS } from '@/lib/masteryBand';
import TopicList, { getListedTopics, isExtraTopic, type TopicProgressStatus } from '@/components/topics/TopicList';
import TopicListSkeleton from '@/components/topics/TopicListSkeleton';
import { pickNextTopic, standingFor, type TopicProgressData } from '@/components/topics/topicStanding';
import { withCommas } from '@/lib/livingHub';
import { DEFAULT_LIVING_GRADES, livingOpenTo } from '@/lib/living/grades';

// The Learn tab in the Notebook look (design/looks/notebook/learn.html), without the
// data loading (src/app/(app)/learn/page.tsx does that), so the dev story page can show
// it with sample numbers. LearnHubView picks this or LearnHubWorld by the child's look.
//
//   Phone: Living Maths (grades in LIVING_GRADES, default 5; unless switched off), then the topics in one column, grouped by
//     family, the one to do next picked out.
//   Tablet: the same, the topics two to a row.
//   Laptop: the topics beside a side pane: Sparky's note about where to carry
//     on, and what the mastery dots mean. A pencil doodle in the corner (laptop
//     only, decoration).
//
// The side pane has no topic links of its own: the topic rows are the only
// links to topic pages, so Learn and Practise → By topic list exactly the same.

export interface LearnHubProps {
  /** The child's grade, or null while it is not known (placeholders show). */
  grade: number | null;
  progress: TopicProgressData | null;
  /** Why `progress` is null, when known (loading, or could not be loaded): see TopicList. */
  progressStatus?: TopicProgressStatus;
  /**
   * How many of the child's grade's questions have an animated explanation (the server reads
   * it from src/lib/livingAvailability.ts); null or absent when Living Maths is switched off,
   * and then there is no Living Maths card.
   */
  livingServed?: number | null;
  /**
   * The grades Living Maths is open to (LIVING_GRADES; default Grade 5). A child whose grade
   * is not among them gets no card.
   */
  livingGrades?: readonly number[];
}

function LivingMathsCard({ served }: { served: number }) {
  return (
    <Link
      href="/learn/living"
      data-testid="learn-living"
      className={`block active:scale-[0.98] transition-transform hover:border-line-strong ${cardClass({})}`}
    >
      <span className="flex items-center gap-3 min-h-[48px]">
        <span
          className="w-12 h-12 rounded-tile border-2 border-line-strong bg-action-soft grid place-items-center text-ink shrink-0 [--icon-fill:var(--color-sparky)]"
          aria-hidden="true"
        >
          <Icon name="sparkle" size={28} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-title text-ink">Living Maths</span>
          <span className="block text-label text-ink-muted">Watch the maths move, one step at a time</span>
          <span className="block text-caption font-bold text-ink-muted mt-0.5" data-testid="learn-living-count">
            {withCommas(served)} questions with an animated explanation
          </span>
        </span>
        <span className="text-label font-extrabold text-action shrink-0 inline-flex items-center gap-1 [--icon-fill:transparent]">
          Watch <Icon name="arrow-right" size={18} />
        </span>
      </span>
    </Link>
  );
}

/** Sparky's note and what the dots mean (laptop only). Both looks show this pane. */
export function LearnSidePane({ grade, progress }: { grade: number; progress: TopicProgressData | null }) {
  const exam = getListedTopics(grade).filter((n) => !isExtraTopic(n));
  const next = progress ? pickNextTopic(exam, progress) : null;
  const allStrong =
    progress !== null &&
    exam.length > 0 &&
    exam.every((n) => {
      const s = standingFor(n, progress);
      return s !== null && (s.band.id === 'strong' || s.band.id === 'mastered');
    });

  let say;
  if (next) {
    say = (
      <>
        {next.kind === 'going' ? 'Carry on with ' : 'Start with '}
        <Highlight wrap>{next.node.name}</Highlight>. Its card has the stops to follow, one at a time.
      </>
    );
  } else if (allStrong) {
    say = <>Every topic is going well. Pick any one to keep it fresh!</>;
  } else {
    say = <>Pick a topic, then follow its stops one at a time.</>;
  }

  return (
    <div className="hidden lap:block space-y-6 lap:sticky lap:top-6">
      <Note title="Sparky says" sparky="hello" sparkySize={56}>
        {say}
      </Note>
      <Card as="section" aria-label="What the dots mean">
        <SectionTitle as="h2" size="title">What the dots mean</SectionTitle>
        <ul className="space-y-2 mt-3">
          {MASTERY_BANDS.map((band) => (
            <li key={band.id} className="min-h-[28px] flex items-center">
              <MasteryDots band={band.id} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** A pencil squiggle for the laptop page corner (decoration only). */
function Doodle() {
  return (
    <svg
      viewBox="0 0 120 56"
      width={120}
      height={56}
      aria-hidden="true"
      focusable="false"
      className="hidden lap:block absolute right-24 top-8 text-ink-muted/50 pointer-events-none"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      filter="url(#rough)"
    >
      <path d="M6 44c10-30 22-34 30-14s18 18 26-4 18-20 26-2 14 20 26-2" />
    </svg>
  );
}

export default function LearnHubNotebook({ grade, progress, progressStatus, livingServed, livingGrades = DEFAULT_LIVING_GRADES }: LearnHubProps) {
  return (
    <WidePage className="relative max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <Doodle />
      <PageHeader title="Learn" subtitle="Pick a topic and see how far you are" avatar />

      <div className="px-4 pt-5 tab:pt-1">
        <Panes
          main={
            <div className="space-y-6">
              {/* Living Maths for the grades in LIVING_GRADES (default Grade 5); none when switched off. */}
              {livingOpenTo(grade, livingGrades) && typeof livingServed === 'number' && livingServed > 0 ? <LivingMathsCard served={livingServed} /> : null}
              {/* The shared topic list. Until the grade is known (rare: just
                  after sign-in) the same space is held by placeholder rows. */}
              {grade !== null ? (
                <TopicList grade={grade} from="learn" progress={progress} progressStatus={progressStatus} />
              ) : (
                <TopicListSkeleton />
              )}
            </div>
          }
          side={grade !== null ? <LearnSidePane grade={grade} progress={progress} /> : undefined}
          tab="minmax(0,1fr)"
          lap={grade !== null ? 'minmax(0,1fr) 320px' : 'minmax(0,1fr)'}
        />
      </div>
    </WidePage>
  );
}
