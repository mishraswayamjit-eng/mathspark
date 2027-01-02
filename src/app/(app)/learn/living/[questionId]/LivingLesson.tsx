'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import TeachPlayer, { type TeachPlayerProps } from '@/components/teach/TeachPlayer';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import { useStudent } from '@/components/shell/StudentProvider';
import type { LivingLessonCard } from '@/lib/living/showcase';
import { DEFAULT_LIVING_GRADES, gradeOfNode, gradesLabel, livingOpenTo } from '@/lib/living/grades';
import { MathsLabel } from '../LivingHome';
import { markWatched, readWatched } from '../watched';

/**
 * One Living Maths lesson: the ordinary lesson player on its stage (a big board,
 * the controls under it, Sparky and the narration beside it from 1180px), with
 * what comes after it. When the lesson has been watched to the end it is ticked
 * on this device and the child is offered a question of the same kind ("Now try one").
 */

export interface LivingLessonProps {
  lesson: LivingLessonCard;
  /** The topic this question belongs to, as a child reads it. */
  topicName: string;
  /** Practice for that topic. */
  practiceHref: string;
  /** Another lesson of the same kind. */
  next: { href: string; title: string } | null;
  /** The lesson already in hand (the developer story page only); children's screens leave this out. */
  initial?: TeachPlayerProps['initial'];
  /** The grades Living Maths is open to (LIVING_GRADES; default Grade 5). */
  livingGrades?: readonly number[];
}

export default function LivingLesson({ lesson, topicName, practiceHref, next, initial, livingGrades = DEFAULT_LIVING_GRADES }: LivingLessonProps) {
  const { student } = useStudent();
  const studentId = student ? student.id : null;
  const afterBox = useRef<HTMLDivElement>(null);
  const [finished, setFinished] = useState(false);
  const [seenBefore, setSeenBefore] = useState(false);

  useEffect(() => {
    setSeenBefore(readWatched(studentId).indexOf(lesson.questionId) !== -1);
  }, [studentId, lesson.questionId]);

  // The player says when the last step has played (once per lesson).
  const handleFinished = useCallback(() => {
    markWatched(studentId, lesson.questionId);
    setFinished(true);
  }, [studentId, lesson.questionId]);

  // Bring "Now try one" into view when it appears, without yanking the board away.
  useEffect(() => {
    if (!finished || !afterBox.current) return;
    const calm = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    afterBox.current.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [finished]);

  // A lesson is for its own grade's children; a grade Living Maths is not open to gets
  // its lessons later, and an open grade has its own list on the Living Maths home.
  const lessonGrade = gradeOfNode(lesson.node);
  if (student && !livingOpenTo(student.grade, lessonGrade === null ? [] : [lessonGrade])) {
    const ownOpen = livingOpenTo(student.grade, livingGrades);
    return ownOpen ? (
      <EmptyState
        title={`This lesson is for ${gradesLabel(lessonGrade === null ? [] : [lessonGrade])}`}
        line="Your grade has its own lessons in Living Maths."
        action={{ label: 'See my lessons', href: '/learn/living' }}
      />
    ) : (
      <EmptyState
        title={`Living Maths is for ${gradesLabel(livingGrades)} just now`}
        line="Lessons for your grade are on the way. Your topics are ready for you!"
        action={{ label: 'Go to my topics', href: '/learn' }}
      />
    );
  }

  const showAfter = finished || seenBefore;

  // Turn the sound on: under the question, or from 1180px (where the board needs the
  // height) in the side pane. Only one of the two is ever shown.
  const soundLine = (where: string) => (
    <p className={`text-label text-ink-muted items-start gap-1.5 ${where}`}>
      <Icon name="sound-on" size={20} className="shrink-0 mt-0.5 text-ink-muted" />
      <span>Sparky talks you through it, so turn your sound on. The speaker button below switches the voice off.</span>
    </p>
  );

  // The question, at the top of the board card.
  const question = (
    <div>
      <p className="font-display text-heading lap:text-display text-ink [overflow-wrap:anywhere]">
        {lesson.maths ? <MathsLabel label={lesson.label} /> : lesson.label}
      </p>
      {soundLine('mt-1 flex min-[1180px]:hidden')}
    </div>
  );

  // What to do next: in the side pane, under the narration.
  const after = (
    <div ref={afterBox} className="scroll-mb-28 tab:scroll-mb-4 min-[1180px]:space-y-4">
      {soundLine('hidden min-[1180px]:flex')}
      {showAfter ? (
        <Card as="section" pop={finished} aria-label="What to do next">
          <p className="font-display text-title text-ink flex items-center gap-2">
            <span>{finished ? 'You watched it all the way!' : 'You have watched this one'}</span>
            <Icon name="star" tone="star" size={26} className="shrink-0" />
          </p>
          <p className="text-label text-ink-muted mt-1">
            {topicName ? `Your turn: try a question from ${topicName}.` : 'Your turn: try a question like this.'}
          </p>
          <div className="flex flex-col gap-3 mt-3" data-testid="living-after">
            <Button href={practiceHref} full iconEnd="arrow-right">
              Now try one
            </Button>
            <Button href={next ? next.href : '/learn/living'} variant="secondary" full>
              {next ? 'Watch another' : 'Pick another lesson'}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );

  return (
    <TeachPlayer
      layout="stage"
      questionId={lesson.questionId}
      onFinished={handleFinished}
      lead={question}
      aside={after}
      initial={initial}
      screenNote={{ lessonTitle: `Living Maths: ${lesson.title}`, topicName: topicName || undefined }}
    />
  );
}
