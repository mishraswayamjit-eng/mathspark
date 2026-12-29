'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import WorkingBoard from '@/components/teach/WorkingBoard';
import { viewFor, type LivingBoardProps } from '@/components/living/boardViews';
import { livingPlan, type LivingLessonData } from '@/lib/living/beats';
import type { TeachBeat } from '@/lib/teach/types';
import LessonAsk from './player/LessonAsk';
import LessonControls from './player/LessonControls';
import { useLessonPlayer } from './player/useLessonPlayer';
import { rememberTeachAvailability } from './player/useTeachAvailable';
import { logContentView } from '@/lib/contentView';
import { registerVoiceSignatures } from '@/lib/speech/serverVoice';

/**
 * "Explain it to me": plays the teacher's lesson for one question.
 *
 * The lesson is fetched from /api/teach/[questionId] and played a beat at a
 * time: the sentence is spoken and shown as a caption while the board is
 * written. It never starts talking before it is put on screen, and all speech
 * stops when it is taken off or given a different question.
 *
 * When the lesson comes with a Living Maths version (`living`), that plays
 * instead, through the same player: the working flows down the page and each
 * sentence has one move (src/components/living/FlowBoard.tsx). The lesson's
 * own story before the equation, and its own ending when the question asks for
 * more than the scene works out, play on the ordinary board (src/lib/living/beats.ts).
 *
 * Everything shown and said is pre-written, pre-checked content. The choices
 * a child taps here are part of the lesson only: nothing is recorded or scored.
 */

export interface TeachPlayerProps {
  questionId: string;
  /** Close the lesson: back to the question, or on to the next one. */
  onClose?: () => void;
  /**
   * Told once when the lesson reaches its end (the last step has played, or the
   * child skipped to the end). It is not told again if the child then watches
   * the lesson again; a different `questionId` starts a fresh count.
   */
  onFinished?: () => void;
  /** Words for the button that closes the lesson at its end. */
  closeLabel?: string;
  /** Shown in place of the lesson when this question has none (the written steps, usually). */
  fallback?: ReactNode;
  /** Extra classes for the outer element. */
  className?: string;
  /**
   * The lesson already in hand (the developer gallery builds it on the server), so
   * nothing is fetched. Children's screens leave this out.
   */
  initial?: { beats: TeachBeat[]; living?: LivingLessonData };
}

type Load =
  | { status: 'loading' }
  | { status: 'ready'; beats: TeachBeat[]; living?: LivingLessonData }
  | { status: 'none' }
  | { status: 'held' }
  | { status: 'trouble' };

const NO_BEATS: TeachBeat[] = [];

export default function TeachPlayer({ questionId, onClose, onFinished, closeLabel, fallback, className, initial }: TeachPlayerProps) {
  const [load, setLoad] = useState<Load>(initial ? { status: 'ready', beats: initial.beats, living: initial.living } : { status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (initial) return undefined;
    let live = true;
    setLoad({ status: 'loading' });
    (async () => {
      try {
        const res = await fetch(`/api/teach/${encodeURIComponent(questionId)}`);
        if (!live) return;
        if (res.status === 404) {
          rememberTeachAvailability(questionId, false);
          setLoad({ status: 'none' });
          return;
        }
        if (res.status === 403) {
          setLoad({ status: 'held' });
          return;
        }
        if (!res.ok) {
          setLoad({ status: 'trouble' });
          return;
        }
        const data = (await res.json()) as { beats?: TeachBeat[]; voiceSigs?: Record<string, string>; living?: LivingLessonData };
        if (!live) return;
        registerVoiceSignatures(data.voiceSigs);
        const beats = Array.isArray(data.beats) ? data.beats : [];
        const living = data.living && data.living.scene && Array.isArray(data.living.scene.lines) ? data.living : undefined;
        setLoad(beats.length > 0 ? { status: 'ready', beats, living } : { status: 'none' });
      } catch {
        if (live) setLoad({ status: 'trouble' });
      }
    })();
    return () => { live = false; };
    // `initial` is fixed for a mounted player (the gallery remounts it per question).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId, attempt]);

  // With no beats the player below is idle and silent.
  // A Living Maths lesson plays as beats too: one per move (src/lib/living/beats.ts).
  // A scene for a board this build cannot draw plays as the ordinary lesson.
  const living = load.status === 'ready' && load.living && viewFor(load.living.scene) ? load.living : undefined;
  const LivingView = living ? viewFor(living.scene) : null;
  const plan = useMemo(() => (living ? livingPlan(living) : null), [living]);
  const beats = load.status === 'ready' ? (plan ? plan.beats : load.beats) : NO_BEATS;
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const player = useLessonPlayer(beats);
  const { view, togglePause, back, forward } = player;
  const playing = load.status === 'ready';

  // A record that the lesson was opened and, later, finished. Nothing is scored.
  const finished = playing && view.stage === 'done';
  useEffect(() => { if (playing) logContentView('teach', questionId); }, [playing, questionId]);
  useEffect(() => { if (finished) logContentView('teach', questionId, true); }, [finished, questionId]);

  // Tell the screen that holds the player, once per lesson. The latest callback is
  // kept in a ref so a new function on every render does not tell it again.
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const toldFinishedRef = useRef(false);
  useEffect(() => { toldFinishedRef.current = false; }, [questionId]);
  useEffect(() => {
    if (!finished || toldFinishedRef.current) return;
    toldFinishedRef.current = true;
    if (onFinishedRef.current) onFinishedRef.current();
  }, [finished]);

  // Keyboard: Space pauses and carries on, the arrow keys step.
  useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target as HTMLElement | null;
      const tag = el && el.tagName ? el.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el && el.isContentEditable)) return;
      if (e.key === ' ' || e.key === 'Spacebar') {
        // On a button, Space presses that button as usual.
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        togglePause();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        back();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        forward();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, togglePause, back, forward]);

  const closeButton = onClose ? (
    <IconButton label="Close the lesson" onClick={onClose}>✕</IconButton>
  ) : null;

  const header = (
    <div className="flex items-center gap-3">
      <div className="flex-shrink-0" aria-hidden="true">
        <Sparky mood={view.stage === 'done' ? 'celebrating' : view.stage === 'asking' ? 'thinking' : 'happy'} size={44} />
      </div>
      <div className="flex-1 min-w-0">
        <h2 className="font-display text-title text-ink leading-tight">Explain it to me</h2>
        {playing && view.stage !== 'ready' && (
          <p className="text-caption font-extrabold text-ink-muted">
            Part {view.index + 1} of {player.total}
          </p>
        )}
      </div>
      {closeButton}
    </div>
  );

  const outer = `space-y-3 ${className ?? ''}`;

  // ── Before there is a lesson to play ────────────────────────────────────────

  if (load.status === 'loading' || (playing && view.stage === 'ready')) {
    return (
      <section className={outer} aria-label="Explain it to me">
        {header}
        <div className="rounded-card border-2 border-line bg-soft px-4 py-8 text-center animate-pulse" role="status">
          <p className="text-body font-bold text-ink">Getting the board ready…</p>
        </div>
      </section>
    );
  }

  if (load.status === 'none') {
    return (
      <section className={outer} aria-label="Explain it to me">
        {header}
        {fallback ? (
          <>
            <p className="text-label font-semibold text-ink-muted leading-relaxed">
              Sparky has not made a lesson for this one yet. Here are the steps instead.
            </p>
            {fallback}
          </>
        ) : (
          <div className="rounded-control border-2 border-line bg-soft px-4 py-5 text-center">
            <p className="text-body font-bold text-ink leading-relaxed">
              <span aria-hidden="true">🌟</span> Sparky has not made a lesson for this one yet.
            </p>
          </div>
        )}
      </section>
    );
  }

  if (load.status === 'held' || load.status === 'trouble') {
    return (
      <section className={outer} aria-label="Explain it to me">
        {header}
        <div className="rounded-control border-2 border-line bg-soft px-4 py-5 text-center space-y-3">
          <p className="text-body font-bold text-ink leading-relaxed">
            {load.status === 'held'
              ? 'This question is in a test you are still doing. The lesson opens once the test is finished.'
              : 'The lesson did not open this time. Shall we try once more?'}
          </p>
          {load.status === 'trouble' && (
            <Button full onClick={() => setAttempt(attempt + 1)}>
              <span aria-hidden="true">↺</span> Try again
            </Button>
          )}
          {onClose && (
            <Button variant="secondary" full onClick={onClose}>
              {closeLabel || 'Back to the question'}
            </Button>
          )}
        </div>
      </section>
    );
  }

  // ── The lesson ──────────────────────────────────────────────────────────────

  const beat = beats[Math.min(view.index, beats.length - 1)];
  const ask = beat.ask;
  const done = view.stage === 'done';
  const showAsk = !!ask && (view.stage === 'asking' || (view.stage === 'reply' && ask.kind === 'choose'));

  return (
    <section className={outer} aria-label="Explain it to me">
      {header}

      {/* Where we are in the lesson */}
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {beats.map((_, i) => (
          <span
            key={i}
            className={`h-2 flex-1 rounded-full border-2 ${
              i < view.index || done ? 'bg-ink border-ink' : i === view.index ? 'bg-action border-ink' : 'bg-white border-line'
            }`}
          />
        ))}
      </div>

      {/* The board. A new key draws it afresh (say it again, back a step, watch again).
          A Living lesson's own intro and ending (story, figures, what is asked after
          the unknown) draw on the ordinary board; the scene draws on the Living board. */}
      {plan && living && LivingView && plan.parts[Math.min(view.index, plan.parts.length - 1)] === 'scene' ? (
        <div className="space-y-2">
          {living.story.length > 0 && (
            <div className="rounded-control border-2 border-line bg-white px-4 py-2">
              <p className="text-caption font-extrabold text-ink-muted">The story</p>
              {living.story.map((line, i) => (
                <p key={i} className="text-label font-bold text-ink leading-snug [overflow-wrap:anywhere]">{line}</p>
              ))}
            </div>
          )}
          <div className="rounded-card border-2 border-line bg-canvas overflow-hidden">
            <LivingView
              key={view.boardRun}
              scene={living.scene}
              cursor={plan.cursors[Math.min(view.index, plan.cursors.length - 1)]}
              cursorKey={view.index}
              animate={view.animate}
              reducedMotion={reducedMotion}
              miss={missOf(plan, view.index, view.stage === 'reply' ? view.picked : null)}
              size="compact"
            />
          </div>
        </div>
      ) : (
        <WorkingBoard key={view.boardRun} ops={player.ops} animateFrom={player.animateFrom} beatMs={view.beatMs} />
      )}

      {/* What the teacher is saying. Read out by a screen reader only when the voice is off. */}
      <div
        className="rounded-control border-2 border-line bg-soft px-4 py-3 min-h-[76px] flex items-center"
        aria-live={player.muted ? 'polite' : 'off'}
      >
        <p key={`${view.index}-${view.stage === 'reply' ? 'r' : 's'}`} className="animate-fade-in text-body font-bold text-ink leading-relaxed [overflow-wrap:anywhere]">
          {view.caption}
        </p>
      </div>

      {player.voiceLost && (
        <p className="text-label font-semibold text-ink-muted leading-snug">
          The voice is having a rest, so read along with the words. Tap the speaker to try the voice again.
        </p>
      )}

      {/* The child's turn */}
      {showAsk && ask && (
        <LessonAsk
          ask={ask}
          answered={view.stage === 'reply'}
          picked={view.picked}
          onChoose={player.choose}
          onReady={player.moveOn}
          onShowMe={player.moveOn}
        />
      )}

      {/* The end: the last beat stays up */}
      {done && (
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="secondary" className="flex-1" onClick={player.restart}>
            <span aria-hidden="true">↺</span> Watch again
          </Button>
          {onClose && (
            <Button className="flex-1" onClick={onClose}>
              {closeLabel || 'Back to the question'} <span aria-hidden="true">→</span>
            </Button>
          )}
        </div>
      )}

      <LessonControls
        paused={view.paused}
        canPause={view.stage === 'saying' || view.stage === 'reply'}
        canGoBack={view.index > 0}
        atEnd={done}
        muted={player.muted}
        slow={player.slow}
        onTogglePause={togglePause}
        onReplay={player.replay}
        onBack={back}
        onSkipToEnd={player.skipToEnd}
        onToggleSlow={player.toggleSlow}
        onToggleMute={player.toggleMute}
      />
    </section>
  );
}

/**
 * After a child's choice that misses in a Living lesson: what the board needs to draw
 * it (the turn, the choice, and the move the turn was about). Null otherwise.
 */
function missOf(plan: ReturnType<typeof livingPlan>, index: number, picked: number | null): LivingBoardProps['miss'] {
  const ask = plan.asks[index];
  const next = plan.cursors[index + 1];
  if (!ask || picked === null || picked === ask.answer || !next) return null;
  return { ask, choice: picked, next, key: index };
}
