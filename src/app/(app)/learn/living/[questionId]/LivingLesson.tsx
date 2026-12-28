'use client';

import { useEffect, useRef, useState } from 'react';
import TeachPlayer from '@/components/teach/TeachPlayer';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { useStudent } from '@/components/shell/StudentProvider';
import type { LivingLessonCard } from '@/lib/living/showcase';
import { MathsLabel } from '../LivingHome';
import { markWatched, readWatched } from '../watched';

/**
 * One Living Maths lesson: the ordinary lesson player, with what comes after it.
 * When the lesson has been watched to the end it is ticked on this device and
 * the child is offered a question of the same kind ("Now try one").
 *
 * The player does not say when a lesson ends, and it is not this screen's to
 * change, so the end is noticed from the page: the player shows its
 * "Watch again" button only once the last step has played.
 */

const END_BUTTON_WORDS = 'Watch again';

export interface LivingLessonProps {
  lesson: LivingLessonCard;
  /** The topic this question belongs to, as a child reads it. */
  topicName: string;
  /** Practice for that topic. */
  practiceHref: string;
  /** Another lesson of the same kind. */
  next: { href: string; title: string } | null;
}

export default function LivingLesson({ lesson, topicName, practiceHref, next }: LivingLessonProps) {
  const { student } = useStudent();
  const studentId = student ? student.id : null;
  const playerBox = useRef<HTMLDivElement>(null);
  const afterBox = useRef<HTMLDivElement>(null);
  const [finished, setFinished] = useState(false);
  const [seenBefore, setSeenBefore] = useState(false);

  useEffect(() => {
    setSeenBefore(readWatched(studentId).indexOf(lesson.questionId) !== -1);
  }, [studentId, lesson.questionId]);

  // Notice the end of the lesson (see the note at the top).
  useEffect(() => {
    const box = playerBox.current;
    if (!box || typeof MutationObserver === 'undefined') return undefined;
    const atEnd = (): boolean => {
      const buttons = box.querySelectorAll('button');
      for (let i = 0; i < buttons.length; i++) {
        if ((buttons[i].textContent || '').indexOf(END_BUTTON_WORDS) !== -1) return true;
      }
      return false;
    };
    const observer = new MutationObserver(() => {
      if (!atEnd()) return;
      observer.disconnect();
      markWatched(studentId, lesson.questionId);
      setFinished(true);
    });
    observer.observe(box, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [studentId, lesson.questionId]);

  // Bring "Now try one" into view when it appears, without yanking the board away.
  useEffect(() => {
    if (!finished || !afterBox.current) return;
    const calm = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    afterBox.current.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [finished]);

  // The lessons are Grade 5 questions; other grades get theirs later.
  if (student && student.grade !== 5) {
    return (
      <EmptyState
        title="Living Maths is for Grade 5 just now"
        line="Lessons for your grade are on the way. Your topics are ready for you!"
        action={{ label: 'Go to my topics', href: '/learn' }}
      />
    );
  }

  const showAfter = finished || seenBefore;

  return (
    <div className="space-y-4">
      <div>
        <p className="font-display text-heading text-ink [overflow-wrap:anywhere]">
          {lesson.maths ? <MathsLabel label={lesson.label} /> : lesson.label}
        </p>
        <p className="text-label text-ink-muted mt-1">
          <span aria-hidden="true">🔊 </span>Sparky talks you through it, so turn your sound on. The speaker button below switches the voice off.
        </p>
      </div>

      <div ref={playerBox}>
        <TeachPlayer questionId={lesson.questionId} />
      </div>

      <div ref={afterBox}>
        {showAfter ? (
          <Card as="section" pop={finished} aria-label="What to do next">
            <p className="font-display text-title text-ink">
              {finished ? 'You watched it all the way!' : 'You have watched this one'}
              <span aria-hidden="true"> ⭐</span>
            </p>
            <p className="text-label text-ink-muted mt-1">
              {topicName ? `Your turn: try a question from ${topicName}.` : 'Your turn: try a question like this.'}
            </p>
            <div className="flex flex-col gap-3 mt-3" data-testid="living-after">
              <Button href={practiceHref} full>
                Now try one <span aria-hidden="true">→</span>
              </Button>
              <Button href={next ? next.href : '/learn/living'} variant="secondary" full>
                {next ? 'Watch another' : 'Pick another lesson'}
              </Button>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
