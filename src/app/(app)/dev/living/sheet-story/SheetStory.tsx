'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import { WidePage } from '@/components/ui/PageColumn';
import WorkPane from '@/components/figures/WorkPane';
import StepPlayer from '@/components/figures/StepPlayer';
import TeachPlayer from '@/components/teach/TeachPlayer';
import LessonSheet from '@/components/teach/LessonSheet';
import { LESSON_LABEL } from '@/components/practice';
import { SparkySays, SidePane, WorkPaneDock, PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import type { LivingLessonData } from '@/lib/living/beats';
import type { TeachBeat } from '@/lib/teach/types';
import type { Question } from '@/types';

interface Lesson {
  questionId: string;
  beats: TeachBeat[];
  living?: LivingLessonData;
}

/**
 * Answers this page's own lesson requests (/api/teach/<id> and its ?check=1) in the
 * browser with the lesson built on the server, so the real working pane plays it with
 * no database. Developer story only.
 */
function answerLessonRequests(lesson: Lesson) {
  if (typeof window === 'undefined') return;
  const w = window as typeof window & { __sheetStoryFetch?: typeof fetch };
  const real = w.__sheetStoryFetch ?? window.fetch.bind(window);
  w.__sheetStoryFetch = real;
  const base = '/api/teach/' + encodeURIComponent(lesson.questionId);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const at = url.indexOf(base);
    if (at >= 0) {
      const rest = url.slice(at + base.length);
      const body = rest.startsWith('?check=1') ? { questionId: lesson.questionId, available: true } : lesson;
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return real(input, init);
  };
}

export default function SheetStory({ question, lesson, board, old = false }: { question: Question; lesson: Lesson; board: string | null; old?: boolean }) {
  // Before any child asks for the lesson (children's effects run before this one's).
  useState(() => {
    answerLessonRequests(lesson);
    return true;
  });
  const [open, setOpen] = useState(false);
  const [paneLesson, setPaneLesson] = useState(false);
  const caption = 'Easy one to fall for. This adds the two numbers. Each of the 8 weeks has 7 days, so multiply. Try once more.';

  return (
    <WidePage className="pb-6 tab:pb-8">
      <div className="px-4 pt-4 tab:px-0">
        <Stage
          className={PRACTICE_STAGE_CLS}
          stage={
            <Card pop className="space-y-4">
              <p className="text-caption font-extrabold text-ink-muted">Sheet story · {board ?? 'ordinary board'} · {question.id}</p>
              <p className="font-display text-question text-ink">{question.questionText}</p>
              <ul className="grid grid-cols-2 gap-3">
                {[question.option1, question.option2, question.option3, question.option4].map((o, i) => (
                  <li key={i} className="rounded-control border-2 border-line px-4 py-3 text-body font-bold text-ink">{o}</li>
                ))}
              </ul>
              <div className="rounded-card border-2 border-success bg-success-soft px-4 py-6 text-body font-bold text-ink">You got it this time!</div>
              <div className="h-[40vh] rounded-card border-2 border-dashed border-line" aria-hidden="true" />
            </Card>
          }
          footer={
            <ActionBar aria-label="Question actions">
              <Button className="flex-1 tab:hidden" icon="play" onClick={() => setOpen(true)}>
                {LESSON_LABEL}
              </Button>
              <Button variant="secondary" className="flex-1 tab:flex-none tab:min-w-[200px]" iconEnd="arrow-right" onClick={() => {}}>
                Next
              </Button>
            </ActionBar>
          }
          side={
            <SidePane
              stick
              sparky={
                <>
                  <SparkySays mood="thinking" caption={caption} />
                  <Button variant="secondary" full icon="chat" onClick={() => {}}>Ask Sparky</Button>
                </>
              }
              pane={
                <WorkPaneDock stick wide={paneLesson}>
                  <WorkPane question={question} stage="answered" mode="practice" onLessonChange={setPaneLesson} />
                </WorkPaneDock>
              }
            />
          }
        />
      </div>
      {open && old && (
        // The sheet as it was before the board took the sheet's height (for comparing).
        <div className="fixed inset-0 z-[95] flex flex-col justify-end tab:justify-center tab:pl-[var(--shell-left,0px)]" role="dialog" aria-modal="true" aria-label={LESSON_LABEL}>
          <div className="absolute inset-0 bg-ink/60" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="relative w-full mx-auto h-[94vh] overflow-y-auto bg-card rounded-t-card border-outline border-b-0 border-line-strong px-4 pt-3 pb-8 animate-slide-up tab:max-w-2xl tab:h-auto tab:max-h-[92vh] tab:rounded-card tab:border-b-outline">
            <TeachPlayer
              questionId={question.id}
              initial={{ beats: lesson.beats, living: lesson.living }}
              onClose={() => setOpen(false)}
              closeLabel="Back to the question"
              fallback={<StepPlayer question={question} />}
            />
          </div>
        </div>
      )}
      {open && !old && (
        <LessonSheet label={LESSON_LABEL} onClose={() => setOpen(false)}>
          <TeachPlayer
            questionId={question.id}
            initial={{ beats: lesson.beats, living: lesson.living }}
            onClose={() => setOpen(false)}
            closeLabel="Back to the question"
            fallback={<StepPlayer question={question} />}
            fill
          />
        </LessonSheet>
      )}
    </WidePage>
  );
}
