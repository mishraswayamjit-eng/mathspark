'use client';

import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { NotebookOnly } from '@/lib/look/LookProvider';
import ErrorScreen from '@/components/ui/ErrorScreen';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import SectionTitle from '@/components/ui/SectionTitle';
import { WidePage } from '@/components/ui/PageColumn';
import { InstallNote } from '@/components/AddToHomeScreen';
import NotFound from '@/app/not-found';
import RootError from '@/app/error';

// The in-between screens, each exactly as the app draws it.
import ChaptersLoading from '../../chapters/loading';
import FlashcardsLoading from '../../flashcards/loading';
import HomeLoading from '../../home/loading';
import LeaderboardLoading from '../../leaderboard/loading';
import ExampleLoading from '../../learn/examples/[exampleId]/loading';
import LessonLevelLoading from '../../learn/lessons/[topicSlug]/[levelId]/loading';
import LevelMapLoading from '../../learn/lessons/[topicSlug]/loading';
import LessonsLoading from '../../learn/lessons/loading';
import LearnLoading from '../../learn/loading';
import ReportLoading from '../../parent/[studentId]/loading';
import PracticeSessionLoading from '../../practice/[topicId]/loading';
import DailyLoading from '../../practice/daily/loading';
import PracticeLoading from '../../practice/loading';
import SkillDrillLevelLoading from '../../practice/skill-drill/[topicId]/loading';
import SkillDrillLoading from '../../practice/skill-drill/loading';
import PublicProfileLoading from '../../profile/[studentId]/loading';
import ProfileLoading from '../../profile/loading';
import ProgressLoading from '../../progress/loading';
import TestSessionLoading from '../../test/[testId]/loading';
import TestResultsLoading from '../../test/[testId]/results/loading';
import TestHistoryLoading from '../../test/history/loading';
import TestLoading from '../../test/loading';

import ChaptersError from '../../chapters/error';
import ChatError from '../../chat/error';
import FlashcardsError from '../../flashcards/error';
import HomeError from '../../home/error';
import LeaderboardError from '../../leaderboard/error';
import LearnError from '../../learn/error';
import ParentError from '../../parent/error';
import PracticeError from '../../practice/[topicId]/error';
import DailyError from '../../practice/daily/error';
import ProfileError from '../../profile/error';
import ProgressError from '../../progress/error';
import StartError from '../../start/error';
import TestError from '../../test/error';

/**
 * Story page for the in-between screens: loading placeholders, error and
 * not-found screens, empty states and the install note, with no database.
 * Closed in production unless unlocked (the /dev layout).
 *
 *   /dev/states-story                      the gallery (errors, empty states, the install note)
 *   /dev/states-story?view=loading-<name>  one route's loading.tsx, full screen
 *   /dev/states-story?view=error-<name>    one route's error.tsx, full screen
 *   /dev/states-story?view=not-found       the page for a link that goes nowhere
 *
 * Grown-up screens (the parent area) are wrapped in NotebookOnly here as their
 * route group's layout does in the app.
 */

type Boundary = ComponentType<{ error: Error & { digest?: string }; reset: () => void }>;

const LOADING: Record<string, ComponentType> = {
  home: HomeLoading,
  learn: LearnLoading,
  lessons: LessonsLoading,
  'level-map': LevelMapLoading,
  'lesson-level': LessonLevelLoading,
  example: ExampleLoading,
  practice: PracticeLoading,
  'practice-session': PracticeSessionLoading,
  daily: DailyLoading,
  'skill-drill': SkillDrillLoading,
  'skill-drill-level': SkillDrillLevelLoading,
  chapters: ChaptersLoading,
  flashcards: FlashcardsLoading,
  test: TestLoading,
  'test-session': TestSessionLoading,
  'test-results': TestResultsLoading,
  'test-history': TestHistoryLoading,
  progress: ProgressLoading,
  leaderboard: LeaderboardLoading,
  profile: ProfileLoading,
  'public-profile': PublicProfileLoading,
  report: ReportLoading,
};

const ERRORS: Record<string, Boundary> = {
  home: HomeError,
  learn: LearnError,
  chapters: ChaptersError,
  chat: ChatError,
  flashcards: FlashcardsError,
  leaderboard: LeaderboardError,
  practice: PracticeError,
  daily: DailyError,
  profile: ProfileError,
  progress: ProgressError,
  start: StartError,
  test: TestError,
  parent: ParentError,
  root: RootError,
};

/** Grown-up screens: always Notebook, as their route group's layout does it. */
const GROWN_UP = new Set(['report', 'parent']);

// A boundary logs the error it is given (never shows it): give it nothing to log.
const STORY_ERROR = undefined as unknown as Error;
const noop = () => {};

function grownUp(name: string, node: ReactNode) {
  return GROWN_UP.has(name) ? <NotebookOnly>{node}</NotebookOnly> : node;
}

function Frame({ title, children, tall = false }: { title: string; children: ReactNode; tall?: boolean }) {
  // `transform` keeps fixed parts (the install note) inside the frame; the
  // install frames also zero the shell's offsets so the note sits at the bottom.
  return (
    <section className="space-y-2">
      <SectionTitle as="h3" size="title">{title}</SectionTitle>
      <div className={`relative overflow-hidden rounded-card border-2 border-dashed border-line [transform:translateZ(0)] ${tall ? 'h-[560px]' : ''}`}>
        {children}
      </div>
    </section>
  );
}

function Gallery() {
  return (
    <WidePage className="min-h-screen px-4 py-6 tab:px-0 pb-24 space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-display text-ink">In-between screens</h1>
        <p className="text-body text-ink-muted max-w-[60ch]">
          Errors, empty states, the install note and loading placeholders, with no database. Each one below
          opens full screen.
        </p>
      </header>

      <div className="grid gap-8 lap:grid-cols-2 lap:items-start">
        <Frame title="Error screen (home)" tall>
          <HomeError error={STORY_ERROR} reset={noop} />
        </Frame>
        <Frame title="Error screen with the page's header (flashcards)" tall>
          <FlashcardsError error={STORY_ERROR} reset={noop} />
        </Frame>
        <Frame title="Error screen with a second way out (tests)" tall>
          <TestError error={STORY_ERROR} reset={noop} />
        </Frame>
        <Frame title="Page not found (no app shell)" tall>
          <NotFound />
        </Frame>
        <Frame title="Grown-up error (parent area, always Notebook)" tall>
          <NotebookOnly>
            <ParentError error={STORY_ERROR} reset={noop} />
          </NotebookOnly>
        </Frame>
        <Frame title="Inline error card">
          <div className="p-4">
            <ErrorScreen layout="inline" title="That list did not load" line="Nothing is lost. Please try again." action={{ label: 'Try again' }} />
          </div>
        </Frame>
      </div>

      <section className="space-y-4">
        <SectionTitle>Empty states</SectionTitle>
        <div className="grid gap-4 tab:grid-cols-2 lap:grid-cols-3">
          <EmptyState title="No practice yet" line="Try a few questions." action={{ label: 'Start practising', href: '/practice' }} />
          <EmptyState title="Nothing to review" line="Questions you miss will wait for you here." mood="cheering" />
          <EmptyState title="Nothing saved yet" line="Tap the star on a card to keep it here." icon="star" />
          <EmptyState title="Your league starts soon" line="Answer a question this week to join." icon="trophy" />
          <EmptyState title="No topics yet" line="Pick your grade in your profile to see them." mood="thinking" />
          <EmptyState title="No tests yet" line="Your finished tests will show up here." icon="paper" />
        </div>
      </section>

      <section className="space-y-4">
        <SectionTitle>Install note</SectionTitle>
        <div className="grid gap-4 lap:grid-cols-2">
          <Frame title="Android and laptops">
            <div className="h-[132px] [--shell-bottom:0px] [--shell-left:0px]">
              <InstallNote isIOS={false} />
            </div>
          </Frame>
          <Frame title="iPhone and iPad">
            <div className="h-[132px] [--shell-bottom:0px] [--shell-left:0px]">
              <InstallNote isIOS />
            </div>
          </Frame>
        </div>
      </section>

      <section className="space-y-4">
        <SectionTitle>Loading placeholder (the shared part)</SectionTitle>
        <div className="grid gap-6 tab:grid-cols-2">
          <LoadingState rows={3} />
          <LoadingState rows={2} shape="card" />
        </div>
      </section>

      <section className="space-y-3">
        <SectionTitle>Full screen</SectionTitle>
        <ul className="flex flex-wrap gap-2">
          {['not-found', ...Object.keys(LOADING).map((k) => `loading-${k}`), ...Object.keys(ERRORS).map((k) => `error-${k}`)].map((v) => (
            <li key={v}>
              <Link href={`/dev/states-story?view=${v}`} className="ui-chip min-h-[48px] px-4 text-label font-bold">
                {v}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </WidePage>
  );
}

export default function StatesStory() {
  const view = useSearchParams()?.get('view') ?? '';
  if (view === 'not-found') return <NotFound />;
  if (view.startsWith('loading-')) {
    const name = view.slice('loading-'.length);
    const Loading = LOADING[name];
    if (Loading) return <>{grownUp(name, <Loading />)}</>;
  }
  if (view.startsWith('error-')) {
    const name = view.slice('error-'.length);
    const Boundary = ERRORS[name];
    if (Boundary) return <>{grownUp(name, <Boundary error={STORY_ERROR} reset={noop} />)}</>;
  }
  return <Gallery />;
}
