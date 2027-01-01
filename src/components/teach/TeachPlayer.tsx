'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import Stage from '@/components/ui/Stage';
import WorkingBoard from '@/components/teach/WorkingBoard';
import { viewFor, type LivingBoardProps } from '@/components/living/boardViews';
import { livingPlan, type LivingLessonData } from '@/lib/living/beats';
import type { TeachBeat } from '@/lib/teach/types';
import BoardBox from './player/BoardBox';
import LessonAsk from './player/LessonAsk';
import LessonControls from './player/LessonControls';
import { useLessonPlayer } from './player/useLessonPlayer';
import { rememberTeachAvailability } from './player/useTeachAvailable';
import { logContentView } from '@/lib/contentView';
import { registerVoiceSignatures } from '@/lib/speech/serverVoice';
import { publishScreenContext, clearScreenContext } from '@/lib/sparkyContext';
import { teachScreenLines } from '@/lib/teach/screenLines';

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
  /**
   * 'column' (default): one narrow column, for the practice sheet and other small
   * places. 'stage': the lesson page's stage (src/components/ui/Stage.tsx): a big
   * board with the step dots, the controls in an ActionBar under it, and Sparky,
   * the narration and the steps in a side pane beside it from 1180px (below it on
   * phones and upright tablets). Put it inside a <WidePage>.
   */
  layout?: 'column' | 'stage';
  /** Stage only: shown at the top of the board card (the question). */
  lead?: ReactNode;
  /** Stage only: shown in the side pane under the narration (what to do next). */
  aside?: ReactNode;
  /**
   * Column only: the player is the whole of a sheet with a fixed height (the phone
   * lesson sheet, src/components/teach/LessonSheet.tsx), and the board takes all the
   * height the rest leaves, so the controls and the end buttons stay on screen. The
   * player's parent must be the sheet's scrolling box.
   */
  fill?: boolean;
  /**
   * Tell Sparky what is on screen (the chat's screen note): the lesson, the line being
   * said and the working so far, with the question's bank id. For a page that is the
   * lesson (Living Maths); the practice sheet leaves this out, since the practice
   * screen already tells Sparky about its question.
   */
  screenNote?: { lessonTitle: string; topicName?: string };
  /**
   * An "Ask Sparky" button beside the cross. For the lesson sheet over the practice
   * screen, which covers the chat: the screen closes the sheet, then opens Sparky.
   */
  onAskSparky?: () => void;
}

type Load =
  | { status: 'loading' }
  | { status: 'ready'; beats: TeachBeat[]; living?: LivingLessonData }
  | { status: 'none' }
  | { status: 'held' }
  | { status: 'trouble' };

const NO_BEATS: TeachBeat[] = [];

// The server has no layout to measure, and React warns about useLayoutEffect there.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export default function TeachPlayer({
  questionId,
  onClose,
  onFinished,
  closeLabel,
  fallback,
  className,
  initial,
  layout = 'column',
  lead,
  aside,
  fill = false,
  screenNote,
  onAskSparky,
}: TeachPlayerProps) {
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
        rememberTeachAvailability(questionId, beats.length > 0);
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

  // What is on screen, for Sparky (only where the page asks for it).
  const noteTitle = screenNote ? screenNote.lessonTitle : '';
  const noteTopic = screenNote && screenNote.topicName ? screenNote.topicName : '';
  const beatNow = playing && beats.length > 0 ? view.index : -1;
  useEffect(() => {
    if (!noteTitle) return;
    const lines = teachScreenLines(beats, beatNow);
    publishScreenContext({
      screen: 'lesson',
      questionId,
      topicName: noteTopic || undefined,
      lessonTitle: noteTitle,
      stepText: lines.stepText || undefined,
      shownLines: lines.shownLines.length > 0 ? lines.shownLines : undefined,
    });
  }, [noteTitle, noteTopic, questionId, beats, beatNow]);
  useEffect(() => {
    if (!noteTitle) return undefined;
    return () => clearScreenContext();
  }, [noteTitle]);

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

  // The steps list (stage, from 1180px) scrolls inside itself to keep the step being
  // played in view; it never scrolls the page.
  const stepsListRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = stepsListRef.current;
    if (!list) return;
    const now = list.querySelector<HTMLElement>('[aria-current="step"]');
    if (!now) return;
    const top = now.offsetTop; // the list is `relative`, so this is measured from its top
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + now.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + now.offsetHeight - list.clientHeight;
  }, [view.index, view.stage]);

  const stage = layout === 'stage';

  // ── Fill (the phone lesson sheet) ─────────────────────────────────────────────
  // The board's area gets what is left of the sheet once the header, the story, the
  // caption, the child's turn, the end buttons and the controls are in. Worked out
  // from the sheet and the other parts only, never from the board, so a board that
  // grows to fill it cannot feed back into it.
  const fills = fill && !stage;
  const sectionRef = useRef<HTMLElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLElement | null>(null);
  const setStoryEl = (el: HTMLElement | null) => { storyRef.current = el; };
  const storyFullRef = useRef(0);
  const [areaH, setAreaH] = useState(0);
  /**
   * The area's own border, top and bottom, in px: read from the page, as the outline's
   * width comes from the look's tokens (--outline-width), so the board inside is given
   * exactly the area's inner height in every look.
   */
  const [areaEdge, setAreaEdge] = useState(0);
  /** The story card takes one line once the scene is moving, when the board would be short of room. */
  const [tight, setTight] = useState(false);
  /** The child opened the folded story again: it stays open for this lesson. */
  const [storyOpen, setStoryOpen] = useState(false);
  const firstSceneBeat = plan ? plan.parts.indexOf('scene') : -1;
  const storyFolds = fills && tight && !storyOpen && firstSceneBeat >= 0 && view.index > firstSceneBeat;
  useIsoLayoutEffect(() => {
    if (!fills) return undefined;
    const section = sectionRef.current;
    const host = section ? section.parentElement : null;
    if (!section || !host) return undefined;
    const measure = () => {
      const area = areaRef.current;
      if (!area) return;
      const cs = window.getComputedStyle(host);
      const room = host.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
      const rest = section.offsetHeight - area.offsetHeight;
      const next = Math.max(FILL_MIN_H, Math.floor(room - rest));
      setAreaH((h) => (h === next ? h : next));
      const acs = window.getComputedStyle(area);
      const edge = (parseFloat(acs.borderTopWidth) || 0) + (parseFloat(acs.borderBottomWidth) || 0);
      setAreaEdge((e) => (e === edge ? e : edge));
      // Would the board be short of room with the story open? Judged with the story
      // at its full height whether or not it is folded now, so it never flips back and forth.
      const story = storyRef.current;
      if (story && !storyFolds) storyFullRef.current = story.offsetHeight;
      const unfolded = next - (story && storyFolds ? Math.max(0, storyFullRef.current - story.offsetHeight) : 0);
      setTight(unfolded < FILL_ROOM_WANTED);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    ro.observe(section);
    return () => ro.disconnect();
  });

  const sparkyMood = view.stage === 'done' ? 'celebrating' : view.stage === 'asking' ? 'thinking' : 'happy';

  const closeButton = onClose || onAskSparky ? (
    <>
      {onAskSparky ? <IconButton label="Ask Sparky" icon="chat" onClick={onAskSparky} /> : null}
      {onClose ? <IconButton label="Close the lesson" icon="close" onClick={onClose} /> : null}
    </>
  ) : null;

  const partLine = playing && view.stage !== 'ready' ? (
    <p className="text-caption font-extrabold text-ink-muted">
      Part {view.index + 1} of {player.total}
    </p>
  ) : null;

  const header = (
    <div className="flex items-center gap-3">
      <div className="flex-shrink-0" aria-hidden="true">
        <Sparky mood={sparkyMood} size={44} />
      </div>
      <div className="flex-1 min-w-0">
        <h2 className="font-display text-title text-ink leading-tight">Explain it to me</h2>
        {partLine}
      </div>
      {closeButton}
    </div>
  );

  const outer = `${fills ? 'flex flex-col gap-3' : 'space-y-3'} ${className ?? ''}`;

  /** The stage's board card: the question, then whatever is in the board's place. */
  const stageCard = (body: ReactNode, dots?: ReactNode) => (
    <Card
      pop
      tape
      pad="none"
      className="px-2 py-3 tab:p-5 flex flex-col gap-3 tab:gap-4 min-[1180px]:min-h-[calc(100dvh-224px)]"
    >
      {lead ? <div className="min-w-0 px-1 tab:px-0">{lead}</div> : null}
      <div className="flex-1 min-h-0 flex flex-col">{body}</div>
      {dots ? <div className="px-1 tab:px-0">{dots}</div> : null}
    </Card>
  );

  /** Before there is a lesson to play, and when there is none: the message, on the stage or in the column. */
  const message = (body: ReactNode) => {
    if (!stage) {
      return (
        <section ref={sectionRef} className={outer} aria-label="Explain it to me">
          {header}
          {body}
        </section>
      );
    }
    return (
      <section className={className} aria-label="Explain it to me">
        <Stage sideWidth="narrow" stage={stageCard(body)} side={<div className="space-y-4">{header}{aside}</div>} />
      </section>
    );
  };

  // ── Before there is a lesson to play ────────────────────────────────────────

  if (load.status === 'loading' || (playing && view.stage === 'ready')) {
    return message(
      <div className="rounded-card border-2 border-line bg-soft px-4 py-8 text-center animate-pulse" role="status">
        <p className="text-body font-bold text-ink">Getting the board ready…</p>
      </div>,
    );
  }

  if (load.status === 'none') {
    return message(
      fallback ? (
        <>
          <p className="text-label font-semibold text-ink-muted leading-relaxed">
            Sparky has not made a lesson for this one yet. Here are the steps instead.
          </p>
          {fallback}
        </>
      ) : (
        <div className="rounded-control border-2 border-line bg-soft px-4 py-5 text-center">
          <p className="text-body font-bold text-ink leading-relaxed">
            Sparky has not made a lesson for this one yet.
          </p>
        </div>
      ),
    );
  }

  if (load.status === 'held' || load.status === 'trouble') {
    return message(
      <div className="rounded-control border-2 border-line bg-soft px-4 py-5 text-center space-y-3">
        <p className="text-body font-bold text-ink leading-relaxed">
          {load.status === 'held'
            ? 'This question is in a test you are still doing. The lesson opens once the test is finished.'
            : 'The lesson did not open this time. Shall we try once more?'}
        </p>
        {load.status === 'trouble' && (
          <Button full icon="replay" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </Button>
        )}
        {onClose && (
          <Button variant="secondary" full onClick={onClose}>
            {closeLabel || 'Back to the question'}
          </Button>
        )}
      </div>,
    );
  }

  // ── The lesson ──────────────────────────────────────────────────────────────

  const beat = beats[Math.min(view.index, beats.length - 1)];
  const ask = beat.ask;
  const done = view.stage === 'done';
  const showAsk = !!ask && (view.stage === 'asking' || (view.stage === 'reply' && ask.kind === 'choose'));
  const onScene = !!(plan && living && LivingView && plan.parts[Math.min(view.index, plan.parts.length - 1)] === 'scene');

  // The board. A new key draws it afresh (say it again, back a step, watch again).
  // A Living lesson's own intro and ending (story, figures, what is asked after
  // the unknown) draw on the ordinary board; the scene draws on the Living board.
  // Either way it sits in a BoardBox, which tells it how much room it has.
  const board =
    onScene && plan && living && LivingView ? (
      <div className="flex-1 flex flex-col gap-2">
        {living.story.length > 0 && (storyFolds ? (
          // Folded to one line to give the board the room; a tap opens it again.
          <button
            ref={setStoryEl}
            type="button"
            onClick={() => setStoryOpen(true)}
            aria-expanded={false}
            aria-label={`The story: ${living.story.join(' ')}. Show all of it`}
            className="w-full min-h-[48px] rounded-control border-2 border-line bg-card px-4 py-1 flex items-center gap-2 text-left hover:border-line-strong"
          >
            <span className="flex-1 min-w-0 flex items-baseline gap-2" aria-hidden="true">
              <span className="shrink-0 text-caption font-extrabold text-ink-muted">The story</span>
              <span className="min-w-0 truncate text-label font-bold text-ink">{living.story.join('  ·  ')}</span>
            </span>
            <Icon name="chevron-down" size={22} className="shrink-0 [--icon-fill:transparent]" />
          </button>
        ) : (
          <div ref={setStoryEl} className="rounded-control border-2 border-line bg-card px-4 py-2">
            <p className="text-caption font-extrabold text-ink-muted">The story</p>
            {living.story.map((line, i) => (
              <p key={i} className="text-label font-bold text-ink leading-snug [overflow-wrap:anywhere]">{line}</p>
            ))}
          </div>
        ))}
        <div className={`${BOARD_FRAME} flex-1 min-h-0 flex-col`}>
          <div ref={fills ? areaRef : undefined} className="flex-1 flex flex-col justify-center rounded-card border-outline border-line bg-canvas overflow-hidden">
            <BoardBox
              board={living.scene.board ?? 'flow'}
              layout={stage ? 'stage' : 'column'}
              reserveBelow={STAGE_RESERVE_BELOW}
              fillHeight={fills && areaH > 0 ? areaH - areaEdge : 0}
            >
              {(size) => (
                <LivingView
                  key={view.boardRun}
                  scene={living.scene}
                  cursor={plan.cursors[Math.min(view.index, plan.cursors.length - 1)]}
                  cursorKey={view.index}
                  animate={view.animate}
                  reducedMotion={reducedMotion}
                  miss={missOf(plan, view.index, view.stage === 'reply' ? view.picked : null)}
                  size={size}
                />
              )}
            </BoardBox>
          </div>
        </div>
      </div>
    ) : fills ? (
      // In the sheet the ordinary board fills the same area, so nothing jumps when the scene starts.
      <div className={`${BOARD_FRAME} flex-col`}>
        <div ref={areaRef}>
          <BoardBox board={null} layout="column" fillHeight={areaH}>
            {() => (
              <WorkingBoard
                key={view.boardRun}
                ops={player.ops}
                animateFrom={player.animateFrom}
                beatMs={view.beatMs}
                className={areaH > 0 ? 'h-[var(--board-h)]' : undefined}
              />
            )}
          </BoardBox>
        </div>
      </div>
    ) : (
      // In the column (no stage) the frame is always a box, so it takes the column's
      // space-y gap above it (a `display: contents` frame cannot hold a margin, and the
      // board inside it would lose its 12px); with no padding it draws nothing in Notebook.
      <div className={`${stage ? BOARD_FRAME : `${BOARD_FRAME_DRESS} flex`} flex-col ${stage ? 'flex-1 min-h-0' : ''}`}>
        <BoardBox board={null} layout={stage ? 'stage' : 'column'} reserveBelow={STAGE_RESERVE_BELOW} className={stage ? 'flex-1' : ''}>
          {() => (
            <WorkingBoard
              key={view.boardRun}
              ops={player.ops}
              animateFrom={player.animateFrom}
              beatMs={view.beatMs}
              className={stage ? 'h-full tab:min-h-[16rem] min-[1180px]:max-h-[var(--board-h)]' : undefined}
            />
          )}
        </BoardBox>
      </div>
    );

  // Where we are in the lesson: one dot per part, done / now / still to come.
  const dots = (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {beats.map((_, i) => (
        <span
          key={i}
          className={`h-2 flex-1 rounded-full border-outline ${
            i < view.index || done
              ? 'bg-[color:var(--lesson-mark-done)] border-line-strong'
              : i === view.index
                ? stage ? 'h-3 bg-hl border-line-strong' : 'bg-[color:var(--lesson-mark-now-column)] border-[color:var(--fill-outline)]'
                : 'bg-[color:var(--lesson-mark-todo)] border-line'
          }`}
        />
      ))}
    </div>
  );

  // What the teacher is saying. Read out by a screen reader only when the voice is off.
  const caption = (
    <p
      key={`${view.index}-${view.stage === 'reply' ? 'r' : 's'}`}
      className={`animate-fade-in font-bold text-ink leading-relaxed [overflow-wrap:anywhere] ${
        stage ? 'text-body min-[1180px]:text-question' : 'text-body'
      }`}
    >
      {view.caption}
    </p>
  );

  const voiceNote = player.voiceLost ? (
    <p className="text-label font-semibold text-ink-muted leading-snug">
      The voice is having a rest, so read along with the words. Tap the speaker to try the voice again.
    </p>
  ) : null;

  // The child's turn
  const turn =
    showAsk && ask ? (
      <LessonAsk
        ask={ask}
        answered={view.stage === 'reply'}
        picked={view.picked}
        onChoose={player.choose}
        onReady={player.moveOn}
        onShowMe={player.moveOn}
      />
    ) : null;

  // The end: the last beat stays up
  const ending = done ? (
    <div className={`flex gap-2 ${stage ? 'flex-col tab:flex-row min-[1180px]:flex-col' : fills ? 'flex-row' : 'flex-col sm:flex-row'}`}>
      <Button variant="secondary" className="flex-1" icon="replay" hideIconUnder={fills ? 440 : undefined} onClick={player.restart}>
        Watch again
      </Button>
      {onClose && (
        <Button className="flex-1" iconEnd="arrow-right" hideIconUnder={fills ? 440 : undefined} onClick={onClose}>
          {closeLabel || 'Back to the question'}
        </Button>
      )}
    </div>
  ) : null;

  const controls = (
    <LessonControls
      layout={stage ? 'bar' : 'row'}
      paused={view.paused}
      canPause={view.stage === 'saying' || view.stage === 'reply'}
      canGoBack={view.index > 0}
      atEnd={done}
      muted={player.muted}
      slow={player.slow}
      onTogglePause={togglePause}
      onReplay={player.replay}
      onBack={back}
      onForward={forward}
      onToggleSlow={player.toggleSlow}
      onToggleMute={player.toggleMute}
    />
  );

  if (!stage) {
    return (
      <section ref={sectionRef} className={outer} aria-label="Explain it to me">
        {header}
        {dots}
        {board}
        <div
          className="rounded-control border-2 border-line bg-soft px-4 py-3 min-h-[76px] flex items-center"
          aria-live={player.muted ? 'polite' : 'off'}
        >
          {caption}
        </div>
        {voiceNote}
        {turn}
        {ending}
        {controls}
      </section>
    );
  }

  // ── The stage ───────────────────────────────────────────────────────────────

  // Earlier lines, dimmed above the one being said (from 1180px, where there is room).
  const earlier: string[] = [];
  for (let i = Math.max(0, view.index - EARLIER_LINES); i < view.index; i++) earlier.push(beats[i].say);
  const steps = stepGroups(beats, plan);
  const nowStep = steps.findIndex((s) => view.index >= s.first && view.index <= s.last);

  const narration = (
    <div className="flex items-end gap-3">
      <div className="shrink-0 hidden min-[1180px]:block" aria-hidden="true">
        <Sparky mood={sparkyMood} size={64} idle={!reducedMotion && view.stage === 'saying' && !view.paused} />
      </div>
      <div className={`flex-1 min-w-0 rounded-card rounded-bl-note border-outline border-line-strong bg-card px-4 py-3 ${done ? '' : 'shadow-hard'}`}>
        {earlier.length > 0 ? (
          <div className="hidden min-[1180px]:block mb-2 space-y-1" aria-hidden="true">
            {earlier.map((line, i) => (
              <p key={view.index - earlier.length + i} className="text-label font-semibold text-ink-muted leading-snug line-clamp-2 [overflow-wrap:anywhere]">
                {line}
              </p>
            ))}
          </div>
        ) : null}
        <div className="min-h-[52px] flex items-center" aria-live={player.muted ? 'polite' : 'off'}>
          {caption}
        </div>
      </div>
    </div>
  );

  // At the child's turn the steps make way for the choices, and at the end for what
  // comes next (the screen's `aside`), so the controls stay on screen at 1180x820.
  const stepsCard =
    steps.length > 1 && !done && !showAsk ? (
      <Card as="section" aria-label="All the steps" className="hidden min-[1180px]:block">
        <h3 className="font-display text-title text-ink mb-2">The whole story</h3>
        <ol ref={stepsListRef} className="relative space-y-1.5 max-h-[28dvh] overflow-y-auto">
          {steps.map((s, i) => {
            const isDone = done || i < nowStep;
            const isNow = !done && i === nowStep;
            return (
              <li
                key={s.first}
                aria-current={isNow ? 'step' : undefined}
                className={`flex items-start gap-3 rounded-control border-outline px-2 py-2 ${
                  isNow ? 'bg-action-soft border-line-strong' : 'border-transparent'
                }`}
              >
                <span
                  className={`mt-0.5 w-8 h-8 shrink-0 rounded-full border-2 grid place-items-center text-label font-extrabold ${
                    isNow
                      ? 'bg-action border-[color:var(--fill-outline)] text-white'
                      : isDone
                        ? STEP_DONE
                        : STEP_TODO
                  }`}
                >
                  {isDone ? <Icon name="check" size={18} /> : i + 1}
                </span>
                <span
                  className={`min-w-0 text-label leading-snug line-clamp-2 [overflow-wrap:anywhere] ${
                    isNow ? 'font-extrabold text-ink' : isDone ? 'font-bold text-ink' : 'font-semibold text-ink-muted'
                  }`}
                >
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
    ) : null;

  return (
    <section className={className} aria-label="Explain it to me">
      <Stage
        sideWidth="narrow"
        stage={stageCard(
          board,
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">{dots}</div>
            <div className="shrink-0">{partLine}</div>
          </div>,
        )}
        footer={controls}
        side={
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="shrink-0 min-[1180px]:hidden" aria-hidden="true">
                <Sparky mood={sparkyMood} size={44} />
              </div>
              <h2 className="flex-1 min-w-0 font-display text-title text-ink leading-tight">Explain it to me</h2>
              {closeButton}
            </div>
            {narration}
            {voiceNote}
            {turn}
            {ending}
            {aside}
            {stepsCard}
          </div>
        }
      />
    </section>
  );
}

/**
 * The frame around the board: nothing in Notebook (`display: contents`, so the frame
 * makes no box and the board lays out exactly as before; an extra box here changes
 * how the ordinary board's `h-full` resolves); in Adventure a night-blue frame with a few stars,
 * the board a light card inside it. Lesson tokens in design/tokens.json (group effect).
 */
const BOARD_FRAME_DRESS =
  'rounded-[var(--lesson-frame-radius)] bg-[color:var(--lesson-frame-bg)] [background-image:var(--lesson-frame-stars)] p-[var(--lesson-frame-pad-sm)] tab:p-[var(--lesson-frame-pad)]';
const BOARD_FRAME = `[display:var(--lesson-frame-display)] ${BOARD_FRAME_DRESS}`;

/** The steps list's round numbers: a step done, a step still to come (lesson tokens). */
const STEP_DONE = 'bg-[color:var(--lesson-step-done-bg)] border-[color:var(--lesson-step-done-ring)] text-[color:var(--lesson-step-done-ink)]';
const STEP_TODO = 'bg-card [border-style:var(--lesson-step-todo-style)] border-[color:var(--lesson-step-todo-ring)] text-ink-muted';

/**
 * In the sheet: the least height the board's area is given, so a board is never given
 * less than the 288px it had before (288 + the area's border). A short screen scrolls
 * the sheet instead.
 */
const FILL_MIN_H = 292;
/** In the sheet: below this much room for the board, the story folds to one line once the scene is moving. */
const FILL_ROOM_WANTED = 380;

/** On the stage from 1180px: what stays visible under the board (dots, the card's padding, the controls). */
const STAGE_RESERVE_BELOW = 176;

/** How many earlier lines of the narration stay up, dimmed, above the one being said. */
const EARLIER_LINES = 2;

interface StepGroup {
  /** The first and last beat of the step. */
  first: number;
  last: number;
  /** What the step is about: the first thing the teacher says in it. */
  label: string;
}

/**
 * The lesson in steps, for the steps list: a Living lesson's intro is one step,
 * each line of its scene one step, its ending one step; an ordinary lesson's
 * beats are a step each.
 */
function stepGroups(beats: TeachBeat[], plan: ReturnType<typeof livingPlan> | null): StepGroup[] {
  const out: StepGroup[] = [];
  let key = '';
  for (let i = 0; i < beats.length; i++) {
    const k = plan ? (plan.parts[i] === 'scene' ? 'scene:' + plan.cursors[i].line : plan.parts[i]) : String(i);
    if (out.length > 0 && k === key) {
      out[out.length - 1].last = i;
    } else {
      out.push({ first: i, last: i, label: beats[i].say });
      key = k;
    }
  }
  return out;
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
