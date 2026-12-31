'use client';

import { useEffect, useRef, useState } from 'react';
import FigureView from './FigureView';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import SectionTitle from '@/components/ui/SectionTitle';
import StepPlayer from './StepPlayer';
import ScratchPad from './ScratchPad';
import TeachPlayer from '@/components/teach/TeachPlayer';
import { useTeachAvailable } from '@/components/teach/player/useTeachAvailable';
import type { Question } from '@/types';

/**
 * The second pane beside (or under) a question.
 *
 *   before answering   the question's figure when it has one, otherwise a
 *                      working space; hints (practice only) and a pencil pad
 *   after answering    the solution (practice and review)
 *
 * In practice, a question that has a lesson offers "Explain it to me": the
 * teacher talks it through on a board, in this pane. After answering it is the
 * main thing here, with "Read the steps" as the quieter choice. Before
 * answering it sits at the bottom of the working space behind a clear line
 * that it shows the whole solution, and taking it counts as the strongest
 * hint. The lesson only ever starts when the child asks for it.
 *
 * A test never shows hints, steps or lessons, whatever the stage. A review
 * goes straight to the steps.
 */

export interface WorkPaneProps {
  question: Question;
  stage: 'answering' | 'answered';
  mode: 'practice' | 'test' | 'review';
  /**
   * How many hints are showing (0 to 3). Pass this together with
   * `onHintLevelUp` when the screen keeps its own count (practice does, since
   * it records hint use). Leave both out and the pane keeps count itself.
   */
  hintLevel?: number;
  onHintLevelUp?: (next: number) => void;
  /**
   * Called when the child takes "Explain it to me" before answering. The lesson
   * shows the whole solution, so the screen should count it as the strongest
   * hint. Left out, the pane raises the hint level to 3 through `onHintLevelUp`
   * (or its own count).
   */
  onLessonBeforeAnswer?: () => void;
  /** Told when a lesson opens (true) and when it closes (false), so the screen can keep quiet meanwhile. */
  onLessonChange?: (open: boolean) => void;
  /** False while the pane is covered or put away: an open lesson is closed, so it never plays unseen. Default true. */
  active?: boolean;
  /** Extra classes for the outer element. */
  className?: string;
}

/** A tablet held upright: the pane is under the question and Sparky, not beside them (src/components/ui/Stage.tsx). */
const TABLET_UPRIGHT = '(min-width: 700px) and (max-width: 1179.98px)';

/** What the pane is showing of the solution: the choice, the lesson, or the written steps. */
type SolutionView = 'choice' | 'lesson' | 'steps';

export default function WorkPane({
  question, stage, mode, hintLevel, onHintLevelUp, onLessonBeforeAnswer, onLessonChange, active, className,
}: WorkPaneProps) {
  const figure = question.visual && question.visual.figure ? question.visual.figure : null;
  const hasFigure = figure !== null;

  const [localLevel, setLocalLevel] = useState(0);
  // The pad is the main thing when there is no figure, and tucked away when there is one.
  const [padOpen, setPadOpen] = useState(!hasFigure);

  // "Explain it to me" is for practice only. One light call says whether this question has a lesson.
  const teach = useTeachAvailable(mode === 'practice' ? question.id : null);
  const [view, setView] = useState<SolutionView>('choice');
  // Before answering: the child has tapped "Explain it to me" and is being told it shows the whole solution.
  const [confirming, setConfirming] = useState(false);

  // A new question: hints hidden again, pad back to its starting state, no lesson playing.
  useEffect(() => {
    setLocalLevel(0);
    setPadOpen(!hasFigure);
    setView('choice');
    setConfirming(false);
  }, [question.id, hasFigure]);

  // Covered or put away: stop the lesson.
  const isActive = active !== false;
  useEffect(() => {
    if (!isActive) setView((v) => (v === 'lesson' ? 'choice' : v));
  }, [isActive]);

  const lessonOpen = mode === 'practice' && view === 'lesson';

  // Closing the lesson puts focus back on "Explain it to me" (the player and its
  // cross are gone), not on the page. Not when the pane was covered or put away.
  const openerRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const refocusRef = useRef(false);
  function closeLesson() {
    refocusRef.current = true;
    setView('choice');
  }
  useEffect(() => {
    if (lessonOpen || !refocusRef.current) return;
    refocusRef.current = false;
    if (openerRef.current) openerRef.current.focus();
  }, [lessonOpen]);

  // On a tablet held upright the pane sits under Sparky, low on the page: when a
  // lesson opens there, bring the pane to the top of the screen so the board and
  // its controls are in view. (From 1180px the pane stays in view beside the question.)
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!lessonOpen || typeof window === 'undefined' || !window.matchMedia) return;
    if (!window.matchMedia(TABLET_UPRIGHT).matches) return;
    const el = sectionRef.current;
    const pane = el ? (el.closest('aside') as HTMLElement | null) ?? el : null;
    if (!pane) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';
    pane.scrollIntoView({ block: 'start', behavior });
    // A later part can draw a taller board (and the page may have been too short to
    // scroll when the lesson opened): when the lesson grows past the bottom of the
    // screen, scroll just enough to show its controls again, never past its top.
    if (!el || typeof ResizeObserver === 'undefined') return;
    const GAP = 16;
    const follow = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const below = r.bottom + GAP - window.innerHeight;
      const room = r.top - GAP;
      const by = Math.min(below, room);
      if (by > 1) window.scrollBy({ top: by, behavior });
    });
    follow.observe(el);
    return () => follow.disconnect();
  }, [lessonOpen]);

  // Tell the screen while a lesson is open (and when this pane goes away with one open).
  const lessonChangeRef = useRef(onLessonChange);
  lessonChangeRef.current = onLessonChange;
  useEffect(() => {
    if (!lessonOpen) return;
    if (lessonChangeRef.current) lessonChangeRef.current(true);
    return () => {
      if (lessonChangeRef.current) lessonChangeRef.current(false);
    };
  }, [lessonOpen]);

  const showSteps = mode === 'review' || (mode === 'practice' && stage === 'answered');

  const level = hintLevel !== undefined ? hintLevel : localLevel;
  const levelUp = onHintLevelUp || setLocalLevel;
  const showHints = mode === 'practice' && !!question.hint1;

  function startLessonBeforeAnswer() {
    // The lesson shows the whole solution: it counts as the strongest hint.
    if (onLessonBeforeAnswer) onLessonBeforeAnswer();
    else levelUp(3);
    setConfirming(false);
    setView('lesson');
  }

  // The lesson keeps its place in the tree across answering, so it carries on
  // playing if the child answers while it is open.
  // Keyed by the question, so a lesson that has finished (or is half-way) is
  // never carried over to, or logged against, the next question.
  const lesson = lessonOpen ? (
    <TeachPlayer
      key={question.id}
      questionId={question.id}
      onClose={closeLesson}
      closeLabel="Back to the question"
      fallback={<StepPlayer question={question} />}
    />
  ) : null;

  if (showSteps) {
    const offerLesson = mode === 'practice' && teach === 'yes';
    const checking = mode === 'practice' && teach === 'checking';
    return (
      <section ref={sectionRef} className={`space-y-4 ${className ?? ''}`} aria-label={lessonOpen ? 'Explain it to me' : 'Step by step solution'}>
        {lesson}
        {!lessonOpen && offerLesson && view === 'choice' && (
          <>
            <SectionTitle size="title" icon="play">How was it solved?</SectionTitle>
            <Button ref={openerRef} full className="min-h-[60px]" onClick={() => setView('lesson')} icon="play">
              Explain it to me
            </Button>
            <p className="text-label font-semibold text-ink-muted leading-relaxed">
              Sparky talks you through it on the board, one move at a time.
            </p>
            <Button variant="quiet" full onClick={() => setView('steps')} icon="book">
              Read the steps
            </Button>
          </>
        )}
        {!lessonOpen && checking && (
          <div className="h-[60px] rounded-control border-2 border-line bg-soft animate-pulse" role="status" aria-label="Getting this ready" />
        )}
        {!lessonOpen && !checking && (!offerLesson || view === 'steps') && (
          <>
            <SectionTitle size="title" icon="book">Step by step</SectionTitle>
            <StepPlayer question={question} />
            {offerLesson && (
              <Button ref={openerRef} variant="quiet" full onClick={() => setView('lesson')} icon="play">
                Explain it to me
              </Button>
            )}
          </>
        )}
      </section>
    );
  }

  const offerLessonFirst = mode === 'practice' && teach === 'yes';

  return (
    <section ref={sectionRef} className={`space-y-4 ${className ?? ''}`} aria-label={lessonOpen ? 'Explain it to me' : hasFigure ? 'Picture for this question' : 'Working space'}>
      {lesson}
      {/* Hidden, not removed, while a lesson plays: the pencil-pad working is kept. */}
      <div className={lessonOpen ? 'hidden' : 'space-y-4'}>
      <SectionTitle size="title" icon={hasFigure ? 'search' : 'pencil-pad'}>
        {hasFigure ? 'Look at the picture' : 'Working space'}
      </SectionTitle>

      {figure && <FigureView spec={figure} />}

      {/* Hints: one at a time, only when asked for */}
      {showHints && level === 0 && (
        <Button variant="secondary" full onClick={() => levelUp(1)} icon="hint">
          Show a hint
        </Button>
      )}
      {showHints && level > 0 && (
        // Only the first, strategy hint is offered before answering. The later
        // hints work the question through, so they wait until after an answer.
        <p role="note" className="bg-hint rounded-control border-2 border-hint-ink/30 px-4 py-3 text-label leading-relaxed font-semibold text-ink flex items-start gap-2">
          <Icon name="hint" size={22} tone="star" className="shrink-0 mt-0.5" /><span>{question.hint1}</span>
        </p>
      )}

      {/* Pencil pad */}
      <div>
        <button
          type="button"
          onClick={() => setPadOpen(!padOpen)}
          aria-expanded={padOpen}
          className="w-full min-h-[48px] px-4 rounded-control border-2 border-line bg-soft text-ink font-extrabold text-label flex items-center justify-between gap-2 hover:border-line-strong transition-colors [--icon-fill:var(--color-hint)]"
        >
          <span className="inline-flex items-center gap-2"><Icon name="pencil-pad" size={24} />Pencil pad</span>
          <Icon name="chevron-down" size={22} className={`[--icon-fill:transparent] motion-safe:transition-transform ${padOpen ? 'rotate-180' : ''}`} />
        </button>
        {/* Kept mounted while closed so the working is still there when it opens again. */}
        <div className={padOpen ? 'mt-2' : 'hidden'}>
          {/* The live coach looks at the pad in practice, before answering (this
              branch is never reached in practice once answered). Never in a
              test, and not while a lesson is playing over the pad. */}
          <ScratchPad
            resetKey={question.id}
            coachFor={mode === 'practice' && !lessonOpen ? { questionId: question.id } : undefined}
          />
        </div>
      </div>

      {/* Explain it to me, before answering: offered quietly, and only after a clear
          line that it shows the whole solution. */}
      {offerLessonFirst && !confirming && (
        <Button ref={openerRef} variant="quiet" full onClick={() => setConfirming(true)} icon="play">
          Explain it to me
        </Button>
      )}
      {offerLessonFirst && confirming && (
        <div className="rounded-control border-2 border-line-strong bg-hint px-4 py-3 space-y-3" role="group" aria-label="Explain it to me">
          <p className="text-label font-bold text-ink leading-relaxed">
            <Icon name="play" size={20} className="inline-block align-[-4px] mr-1 [--icon-fill:transparent]" />This shows the whole solution, from start to finish. It is fine to
            watch it, or you can have a go yourself first.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button className="flex-1" onClick={startLessonBeforeAnswer}>
              Yes, explain it
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
              I&apos;ll try first
            </Button>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
