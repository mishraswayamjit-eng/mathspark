'use client';

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { publishScreenContext, clearScreenContext } from '@/lib/sparkyContext';
import { slideScreenContext } from '@/lib/screenNotes';
import SlideRenderer from './SlideRenderer';
import { toSlides } from '@/lib/lessonSlideAdapter';
import AiExplainInline from '@/components/AiExplainInline';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Icon from '@/components/ui/Icon';
import type { Lesson, Slide } from '@/types/lesson';
import { lessonTopicLook } from './learnLooks';

interface LessonViewerProps {
  lessons: Lesson[];
  onDone: () => void;
  /** Identify the lesson for the AI "explain differently" feature. */
  topicSlug?: string;
  levelId?: number;
  /** The lesson level's name, for Sparky's screen note. */
  title?: string;
}

// ── Slide Mode ────────────────────────────────────────────────────────────────

function SlideModeViewer({
  lessons,
  onDone,
  topicSlug,
  levelId,
  title,
}: LessonViewerProps) {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const lesson = lessons[lessonIndex];
  const isLastLesson = lessonIndex === lessons.length - 1;

  // Get slides: prefer authored slides, fall back to auto-generated
  const slides: Slide[] = useMemo(
    () => (lesson.slides?.length ? lesson.slides : toSlides(lesson)),
    [lesson],
  );

  const isLastSlide = slideIndex === slides.length - 1;

  // Tell Sparky which lesson and slide are on screen (the lesson's own words only).
  const slideNow = slides[Math.min(slideIndex, slides.length - 1)];
  useEffect(() => {
    publishScreenContext(slideScreenContext(title, lesson.title, slideNow));
  }, [title, lesson.title, slideNow]);
  useEffect(() => () => clearScreenContext(), []);

  const nextSlide = useCallback(() => {
    if (isLastSlide) {
      // Advance to next lesson or finish
      if (isLastLesson) {
        onDone();
      } else {
        setLessonIndex((i) => i + 1);
        setSlideIndex(0);
      }
    } else {
      setSlideIndex((i) => i + 1);
    }
  }, [isLastSlide, isLastLesson, onDone]);

  const prevSlide = useCallback(() => {
    if (slideIndex > 0) {
      setSlideIndex((i) => i - 1);
    } else if (lessonIndex > 0) {
      // Go back to previous lesson's last slide
      const prevLesson = lessons[lessonIndex - 1];
      const prevSlides = prevLesson.slides?.length
        ? prevLesson.slides
        : toSlides(prevLesson);
      setLessonIndex((i) => i - 1);
      setSlideIndex(prevSlides.length - 1);
    }
  }, [slideIndex, lessonIndex, lessons]);

  // Swipe gesture
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    touchStartX.current = null;
    if (diff > 50) nextSlide();      // swipe left → next
    else if (diff < -50) prevSlide(); // swipe right → prev
  }, [nextSlide, prevSlide]);

  // Progress calculations
  const totalSlidesAllLessons = useMemo(() => {
    return lessons.reduce((sum, l) => {
      const s = l.slides?.length ? l.slides : toSlides(l);
      return sum + s.length;
    }, 0);
  }, [lessons]);

  const completedSlides = useMemo(() => {
    let count = 0;
    for (let i = 0; i < lessonIndex; i++) {
      const l = lessons[i];
      const s = l.slides?.length ? l.slides : toSlides(l);
      count += s.length;
    }
    return count + slideIndex;
  }, [lessons, lessonIndex, slideIndex]);

  // Button label
  const buttonLabel = isLastSlide
    ? isLastLesson
      ? 'Start Quiz!'
      : 'Next Lesson'
    : 'Continue';

  const look = topicSlug ? lessonTopicLook(topicSlug) : undefined;

  // The lesson stage (src/components/ui/Stage.tsx): the slide large on the
  // stage card, Back and Continue in an ActionBar (fixed to the bottom on a
  // phone, under the card from `tab`), and beside it from 1180px the level's
  // lessons and "explain it differently".
  return (
    <div className="animate-fade-in">
      <Stage
        sideWidth="narrow"
        stage={
          <Card pop tape pad="none" className="px-4 pt-6 pb-4 tab:px-7 tab:pt-8 tab:pb-6 flex flex-col gap-3 min-[1180px]:min-h-[calc(100dvh-260px)]">
            {/* ── Progress section ── */}
            <div>
              {/* Lesson dots */}
              <div className="flex items-center justify-center gap-1.5 mb-2" aria-hidden="true">
                {lessons.map((_, i) => (
                  <div
                    key={i}
                    className={`h-2.5 rounded-full border-outline transition-all duration-300 ${
                      i === lessonIndex ? 'w-7 bg-action border-[color:var(--fill-outline)]' : i < lessonIndex ? 'w-2.5 bg-[color:var(--lesson-mark-done)] border-line-strong' : 'w-2.5 bg-[color:var(--lesson-mark-todo)] border-line'
                    }`}
                  />
                ))}
              </div>

              {/* Slide progress bar */}
              <div className="w-full h-3 ui-meter" role="progressbar" aria-label="Lesson progress">
                <div
                  className="h-full rounded-full ui-hatch [--hatch-a:var(--color-action)] [--hatch-b:var(--color-action-dark)] transition-[width] duration-500"
                  style={{
                    width: `${((completedSlides + 1) / totalSlidesAllLessons) * 100}%`,
                  }}
                />
              </div>
              <p className="text-label font-extrabold text-ink-muted mt-2 text-center">{lesson.title}</p>
            </div>

            {/* ── Slide content ── */}
            <div
              key={`${lessonIndex}-${slideIndex}`}
              className="flex-1 flex flex-col justify-center animate-fade-in"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <SlideRenderer slide={slides[slideIndex]} look={look} />
            </div>
          </Card>
        }
        footer={
          <ActionBar aria-label="Lesson buttons" className="tab:justify-end">
            {(slideIndex > 0 || lessonIndex > 0) && (
              <Button variant="secondary" onClick={prevSlide} icon="prev-step" className="flex-1 tab:flex-none tab:min-w-[160px]">
                Back
              </Button>
            )}
            <Button onClick={nextSlide} iconEnd="arrow-right" className="flex-1 tab:flex-none tab:min-w-[220px]">
              {buttonLabel}
            </Button>
          </ActionBar>
        }
        side={
          <div className="space-y-4">
            {/* The level's lessons, the one being read lit (from `tab`). */}
            <Card as="section" aria-label="The lessons in this level" className="hidden tab:block">
              <h2 className="font-display text-title text-ink mb-2">In this level</h2>
              <ol className="space-y-1.5">
                {lessons.map((l, i) => {
                  const isNow = i === lessonIndex;
                  const isDone = i < lessonIndex;
                  return (
                    <li
                      key={l.id}
                      aria-current={isNow ? 'step' : undefined}
                      className={`flex items-start gap-3 rounded-control border-outline px-2 py-2 ${isNow ? 'bg-action-soft border-line-strong' : 'border-transparent'}`}
                    >
                      <span
                        className={`mt-0.5 w-8 h-8 shrink-0 rounded-full border-2 grid place-items-center text-label font-extrabold [--icon-fill:transparent] ${
                          isNow ? 'bg-action border-[color:var(--fill-outline)] text-white' : isDone ? 'bg-[color:var(--lesson-step-done-bg)] border-[color:var(--lesson-step-done-ring)] text-[color:var(--lesson-level-done-ink)]' : 'bg-card [border-style:var(--lesson-step-todo-style)] border-[color:var(--lesson-step-todo-ring)] text-ink-muted'
                        }`}
                        aria-hidden="true"
                      >
                        {isDone ? <Icon name="check" size={18} /> : i + 1}
                      </span>
                      <span className={`min-w-0 text-label leading-snug [overflow-wrap:anywhere] ${isNow ? 'font-extrabold text-ink' : isDone ? 'font-bold text-ink' : 'font-semibold text-ink-muted'}`}>
                        {l.title}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </Card>

            {/* ── "I'm confused" AI re-explanation (Feature 3) ── */}
            {topicSlug && levelId !== undefined && (
              <AiExplainInline
                key={lesson.id}
                endpoint="/api/ai/lesson-reexplain"
                body={{ topicSlug, levelId, lessonId: lesson.id }}
                buttonLabel="I'm confused — explain it differently"
                heading="Sparky explains it another way"
              />
            )}
          </div>
        }
      />
    </div>
  );
}

// ── Main LessonViewer ─────────────────────────────────────────────────────────

export default function LessonViewer(props: LessonViewerProps) {
  // Use slide mode for all lessons — the adapter auto-generates slides
  // from old-format lessons, so every lesson gets the slide treatment.
  return <SlideModeViewer {...props} />;
}
