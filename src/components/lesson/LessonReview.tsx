'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { publishScreenContext } from '@/lib/sparkyContext';
import { slideScreenContext } from '@/lib/screenNotes';
import { toSlides } from '@/lib/lessonSlideAdapter';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import SlideRenderer from './SlideRenderer';
import type { Lesson, Slide } from '@/types/lesson';
import type { TopicLook } from './learnLooks';

interface LessonReviewProps {
  lessons: Lesson[];
  /** The first lesson to show again and the last (the same one when the question maps to a lesson). */
  from: number;
  to: number;
  look?: TopicLook;
  /** The lesson level's name, for Sparky's screen note. */
  title?: string;
  /** Back to the quiz question, just as it was left. */
  onClose: () => void;
}

interface Place {
  lesson: number;
  slide: number;
}

function slidesOf(lesson: Lesson): Slide[] {
  return lesson.slides?.length ? lesson.slides : toSlides(lesson);
}

/**
 * "See it again" from a lesson quiz: the teaching slides of one lesson (or, when the
 * question maps to no single lesson, the level's lessons from the start), with Back,
 * Next and "Back to the question". Nothing here is graded or saved: the quiz keeps its
 * place and score underneath and picks up where it was.
 */
export default function LessonReview({ lessons, from, to, look, title, onClose }: LessonReviewProps) {
  const places = useMemo(() => {
    const out: Place[] = [];
    for (let l = Math.max(0, from); l <= Math.min(to, lessons.length - 1); l++) {
      const n = slidesOf(lessons[l]).length;
      for (let s = 0; s < n; s++) out.push({ lesson: l, slide: s });
    }
    return out;
  }, [lessons, from, to]);
  const [at, setAt] = useState(0);
  const closeRef = useRef<HTMLSpanElement>(null);

  const place = places[Math.min(at, places.length - 1)];
  const lesson = place ? lessons[place.lesson] : undefined;
  const slide = lesson && place ? slidesOf(lesson)[place.slide] : undefined;
  const isFirst = at === 0;
  const isLast = at >= places.length - 1;

  useEffect(() => {
    if (lesson) publishScreenContext(slideScreenContext(title, lesson.title, slide));
  }, [title, lesson, slide]);

  // At the last slide, the way back to the question is the next thing to press.
  useEffect(() => {
    if (isLast) closeRef.current?.querySelector('button')?.focus();
  }, [isLast]);

  if (!lesson || !slide) {
    return null;
  }

  return (
    <div className="animate-fade-in">
      <Stage
        sideWidth="narrow"
        stage={
          <Card pop tape pad="none" className="px-4 pt-6 pb-4 tab:px-7 tab:pt-8 tab:pb-6 flex flex-col gap-3">
            <p className="text-label font-extrabold text-ink-muted text-center">
              See it again: {lesson.title}
            </p>
            <p className="text-caption text-ink-muted text-center" aria-live="polite">
              {at + 1} of {places.length}
            </p>
            <div key={at} className="flex-1 flex flex-col justify-center animate-fade-in">
              <SlideRenderer slide={slide} look={look} />
            </div>
          </Card>
        }
        footer={
          <ActionBar aria-label="See it again buttons" className="tab:justify-end">
            {!isFirst && (
              // Icon only on a phone: three labelled buttons do not fit beside the docked Ask Sparky button.
              <Button variant="secondary" icon="prev-step" hideLabelUnder="tab" onClick={() => setAt((i) => Math.max(0, i - 1))} className="flex-none tab:min-w-[140px]">
                Back
              </Button>
            )}
            {!isLast && (
              <Button variant="secondary" iconEnd="arrow-right" onClick={() => setAt((i) => Math.min(places.length - 1, i + 1))} className="flex-1 tab:flex-none tab:min-w-[140px]">
                Next
              </Button>
            )}
            <span ref={closeRef} className="contents">
              <Button variant={isLast ? 'primary' : 'quiet'} onClick={onClose} className="flex-1 tab:flex-none tab:min-w-[220px]">
                Back to the question
              </Button>
            </span>
          </ActionBar>
        }
      />
    </div>
  );
}
