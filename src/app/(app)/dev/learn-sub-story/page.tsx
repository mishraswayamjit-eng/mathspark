'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import ListRow from '@/components/ui/ListRow';
import LoadingState from '@/components/ui/LoadingState';
import EmptyState from '@/components/ui/EmptyState';
import LevelMap from '@/components/lesson/LevelMap';
import LessonViewer from '@/components/lesson/LessonViewer';
import LessonQuiz from '@/components/lesson/LessonQuiz';
import LessonComplete from '@/components/lesson/LessonComplete';
import HandsOnPlayer from '@/components/handsOn/HandsOnPlayer';
import ConceptItemView from '@/components/concept-trainer/ConceptItemView';
import WorkedExampleView, { type WorkedExample } from '../../learn/examples/[exampleId]/WorkedExampleView';
import { getLesson } from '@/lib/handsOn/partition';
import type { LessonLevel } from '@/types/lesson';
import type { ConceptTrainer } from '@/types/conceptTrainer';

/**
 * Developer story page for the Learn sub-pages in the Notebook look: the level
 * map, the concept lesson player (slides, quiz, the end card), a hands-on lesson
 * part-way and at its end, a concept-trainer item and a solved example. The
 * content comes from the same JSON routes the real pages use (no database), and
 * nothing is saved: the callbacks here only move between screens.
 *
 *   /dev/learn-sub-story              the list of screens
 *   /dev/learn-sub-story?s=<screen>   one screen (levels, lesson, quiz, complete,
 *                                     complete-low, hands, hands-done, trainer,
 *                                     example, example-all)
 *
 * Closed in production unless unlocked (the /dev layout).
 */

const SCREENS: Array<{ id: string; title: string; sub: string }> = [
  { id: 'levels', title: 'Level map', sub: 'Fractions: one level done, one next, three later' },
  { id: 'lesson', title: 'Concept lesson', sub: 'Fractions level 1, the slides' },
  { id: 'quiz', title: 'Lesson quiz', sub: 'Fractions level 1, the quiz' },
  { id: 'complete', title: 'Level passed', sub: 'The end card, 4 of 5 with XP' },
  { id: 'complete-low', title: 'Level not passed yet', sub: 'The end card, 2 of 5' },
  { id: 'hands', title: 'Hands-on lesson', sub: 'Equal parts, part-way through' },
  { id: 'hands-done', title: 'Hands-on lesson done', sub: 'Equal parts, the last screen' },
  { id: 'trainer', title: 'Concept trainer item', sub: 'Fractions G4, module 1, item 1' },
  { id: 'example', title: 'Solved example', sub: 'Before Sparky starts' },
  { id: 'example-all', title: 'Solved example, all steps', sub: 'Every step shown' },
];

const FAKE_PROGRESS = [{ levelId: 1, quizScore: 100 }];
const FAKE_XP = { total: 35, base: 20, scoreBonus: 10, firstTimeBonus: 5, perfectBonus: 0 };

export default function LearnSubStoryPage({ searchParams }: { searchParams: { s?: string } }) {
  const screen = searchParams.s ?? '';
  if (!screen) return <ScreenList />;
  if (screen === 'levels' || screen === 'lesson' || screen === 'quiz' || screen.startsWith('complete')) {
    return <LessonScreens screen={screen} />;
  }
  if (screen === 'hands' || screen === 'hands-done') return <HandsScreen done={screen === 'hands-done'} />;
  if (screen === 'trainer') return <TrainerScreen />;
  if (screen === 'example' || screen === 'example-all') return <ExampleScreen all={screen === 'example-all'} />;
  return <ScreenList />;
}

function ScreenList() {
  return (
    <WidePage className="min-h-screen max-w-[860px] pb-24 tab:pb-12">
      <PageHeader title="Learn sub-pages" subtitle="Developer story" backHref="/dev" backLabel="Back" />
      <ul className="px-4 pt-5 tab:pt-1 grid grid-cols-1 gap-3 tab:grid-cols-2">
        {SCREENS.map((s) => (
          <li key={s.id}>
            <ListRow href={`/dev/learn-sub-story?s=${s.id}`} icon="play" title={s.title} sub={s.sub} />
          </li>
        ))}
      </ul>
    </WidePage>
  );
}

function Missing({ what }: { what: string }) {
  return (
    <WidePage className="min-h-screen max-w-[560px] pb-24">
      <PageHeader title="Learn sub-pages" backHref="/dev/learn-sub-story" backLabel="Back" />
      <div className="px-4 pt-5">
        <EmptyState mood="thinking" title={`Sparky could not load ${what}.`} />
      </div>
    </WidePage>
  );
}

function LessonScreens({ screen }: { screen: string }) {
  const [levels, setLevels] = useState<LessonLevel[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('/api/lessons/fractions')
      .then((r) => { if (!r.ok) throw new Error('Fetch failed'); return r.json(); })
      .then((d: { levels?: LessonLevel[] }) => setLevels(d.levels ?? []))
      .catch(() => setFailed(true));
  }, []);
  if (failed) return <Missing what="the fractions lessons" />;
  if (!levels) return <LoadingState rows={4} label="Getting the lessons ready" />;
  const level = levels[0];
  if (!level) return <Missing what="the fractions lessons" />;
  const back = () => { window.location.href = '/dev/learn-sub-story'; };

  if (screen === 'levels') {
    return (
      <WidePage className="min-h-screen max-w-[1240px] pb-24 tab:pb-12">
        <PageHeader title="Fractions" backHref="/dev/learn-sub-story" backLabel="Back" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[760px]">
          <LevelMap topicSlug="fractions" levels={levels} progress={FAKE_PROGRESS} family="parts" />
        </div>
      </WidePage>
    );
  }

  const chip = screen === 'lesson' ? 'Learning' : screen === 'quiz' ? 'Quiz' : null;
  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader
        title={level.label}
        backHref="/dev/learn-sub-story"
        backLabel="Back"
        right={chip ? <span className="shrink-0 text-caption font-extrabold text-white">{chip}</span> : undefined}
      />
      <div className="px-3 pt-5 tab:px-0 tab:pt-1">
        {screen === 'lesson' && <LessonViewer lessons={level.lessons} onDone={back} />}
        {screen === 'quiz' && <LessonQuiz questions={level.quiz} onComplete={back} />}
        {screen === 'complete' && (
          <LessonComplete score={4} total={5} xp={FAKE_XP} isFirstTime onBackToLevels={back} onReview={back} />
        )}
        {screen === 'complete-low' && (
          <LessonComplete score={2} total={5} xp={null} isFirstTime={false} onBackToLevels={back} onReview={back} />
        )}
      </div>
    </WidePage>
  );
}

function HandsScreen({ done }: { done: boolean }) {
  const lesson = getLesson('fr-equal-parts');
  if (!lesson) return <Missing what="the hands-on lesson" />;
  return <HandsOnPlayer key={done ? 'done' : 'mid'} lesson={lesson} startAt={done ? 999 : 2} />;
}

function TrainerScreen() {
  const [trainer, setTrainer] = useState<ConceptTrainer | null>(null);
  const [failed, setFailed] = useState(false);
  const [itemIndex, setItemIndex] = useState(0);
  useEffect(() => {
    fetch('/api/concept-trainers/fractions-g4')
      .then((r) => { if (!r.ok) throw new Error('Fetch failed'); return r.json(); })
      .then((d: ConceptTrainer) => setTrainer(d))
      .catch(() => setFailed(true));
  }, []);
  if (failed) return <Missing what="the concept trainer" />;
  if (!trainer) return <LoadingState rows={4} label="Getting the trainer ready" />;
  const mod = trainer.modules[0];
  const item = mod?.items[itemIndex];
  if (!mod || !item) return <Missing what="the concept trainer" />;
  const hasNext = itemIndex + 1 < mod.items.length;
  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader title={trainer.title} backHref="/dev/learn-sub-story" backLabel="Back to list" />
      <ConceptItemView
        key={item.code}
        module={mod}
        item={item}
        index={itemIndex + 1}
        total={mod.items.length}
        onBack={() => { window.location.href = '/dev/learn-sub-story'; }}
        onNext={hasNext ? () => setItemIndex(itemIndex + 1) : null}
      />
    </WidePage>
  );
}

function ExampleScreen({ all }: { all: boolean }) {
  const [example, setExample] = useState<WorkedExample | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('/api/worked-examples?id=WE_0001')
      .then((r) => { if (!r.ok) throw new Error('Fetch failed'); return r.json(); })
      .then((d: { example?: WorkedExample }) => { if (d.example) setExample(d.example); else setFailed(true); })
      .catch(() => setFailed(true));
  }, []);
  if (failed) return <Missing what="the solved example" />;
  if (!example) return <LoadingState rows={4} label="Getting the example ready" />;
  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader
        title="Sparky explains"
        backHref="/dev/learn-sub-story"
        backLabel="Back"
        right={<span className="shrink-0 text-caption font-extrabold text-white">{example.difficulty}</span>}
      />
      <WorkedExampleView key={all ? 'all' : 'start'} example={example} start={all ? 'all' : 'start'} />
    </WidePage>
  );
}
