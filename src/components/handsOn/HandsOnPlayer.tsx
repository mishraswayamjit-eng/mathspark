'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Sparky from '@/components/Sparky';
import { useReadAloud } from '@/hooks/useReadAloud';
import { toSpeech } from '@/lib/speech/mathToSpeech';
import { publishScreenContext, clearScreenContext, requestOpenSparky } from '@/lib/sparkyContext';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Stamp from '@/components/ui/Stamp';
import { WidePage } from '@/components/ui/PageColumn';
import {
  HANDS_ON_TOPIC, getFigure, meetsTarget, colouredAmount, colouredFraction, solveTarget, nextLessonId,
  type HandsOnLesson, type LessonScreen,
} from '@/lib/handsOn/partition';
import PartitionShape, { MathText } from './PartitionShape';
import { logContentView } from '@/lib/contentView';

const SOUND_KEY = 'mathspark_handson_sound';
export const DONE_KEY = 'mathspark_handson_done';

const PRAISE = ['Great job! ⭐', 'You got it! 🎯', 'Excellent thinking! 🧠', 'Well done! 🌟'];

type Status = 'working' | 'right' | 'shown';

type Step =
  | { type: 'screen'; screen: LessonScreen; index: number }
  | { type: 'checkIntro' }
  | { type: 'done' };

/** The lesson's screens, with a short pause before the skill check and a finish screen. */
function buildSteps(lesson: HandsOnLesson): Step[] {
  const steps: Step[] = [];
  let introduced = false;
  for (let i = 0; i < lesson.screens.length; i++) {
    const screen = lesson.screens[i];
    if (screen.kind === 'check' && !introduced) {
      steps.push({ type: 'checkIntro' });
      introduced = true;
    }
    steps.push({ type: 'screen', screen, index: i });
  }
  steps.push({ type: 'done' });
  return steps;
}

function emptyShading(count: number): boolean[] {
  const out: boolean[] = [];
  for (let i = 0; i < count; i++) out.push(false);
  return out;
}

function saveScore(lessonId: string, score: number, outOf: number) {
  try {
    const raw = localStorage.getItem(DONE_KEY);
    const done = raw ? (JSON.parse(raw) as Record<string, { score: number; outOf: number }>) : {};
    const before = done[lessonId];
    if (!before || score >= before.score) done[lessonId] = { score, outOf };
    localStorage.setItem(DONE_KEY, JSON.stringify(done));
  } catch {
    // Storage can be unavailable (private mode); the lesson still works, it is just not remembered.
  }
}

export interface HandsOnPlayerProps {
  lesson: HandsOnLesson;
  /** The step to open on (the developer story page only; children's screens leave this out). */
  startAt?: number;
}

export default function HandsOnPlayer({ lesson, startAt = 0 }: HandsOnPlayerProps) {
  const steps = useMemo(() => buildSteps(lesson), [lesson]);
  const teachCount = useMemo(() => lesson.screens.filter((s) => s.kind !== 'check').length, [lesson]);
  const checkCount = lesson.screens.length - teachCount;

  const [stepIndex, setStepIndex] = useState(Math.max(0, Math.min(startAt, steps.length - 1)));
  const [shaded, setShaded] = useState<boolean[]>([]);
  const [status, setStatus] = useState<Status>('working');
  const [message, setMessage] = useState<string | null>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [tries, setTries] = useState(0);
  const [checkResults, setCheckResults] = useState<boolean[]>([]);
  const [sound, setSound] = useState(true);

  const { speak, stop, supported } = useReadAloud();

  const step = steps[stepIndex];
  const screen = step.type === 'screen' ? step.screen : null;
  const task = screen && screen.kind !== 'see' ? screen : null;
  const figure = task ? getFigure(task.figure) : null;
  const isCheck = screen?.kind === 'check';
  // One colour for the lesson, another for the skill check.
  const tone = isCheck ? 'strong' : 'action';

  useEffect(() => {
    try { setSound(localStorage.getItem(SOUND_KEY) !== 'off'); } catch { /* keep the default */ }
  }, []);

  // Sparky says the screen's line aloud.
  const line = screen && screen.kind !== 'check' ? screen.say : '';
  useEffect(() => {
    if (!sound || !supported || !line) return;
    speak(toSpeech(line));
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex, sound, supported]);

  // The child looks away (another tab, another app, the screen locked): Sparky stops talking.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stop]);

  // Tell the Sparky widget what is on screen, so "help me with this" works here too.
  const colouredNow = figure && task ? colouredFraction(figure, shaded, task.target[1]) : '';
  useEffect(() => {
    if (!task || !figure) {
      clearScreenContext();
      return;
    }
    publishScreenContext({
      screen: 'practice',
      topicName: HANDS_ON_TOPIC,
      questionText: `${task.prompt} (A hands-on lesson: the child taps the pieces of a shape to colour them. The shape has ${figure.pieces.length} pieces, not all the same size. So far the child has coloured ${colouredNow}.)`,
    });
  }, [task, figure, colouredNow]);
  useEffect(() => () => clearScreenContext(), []);

  const toggle = useCallback((i: number) => {
    setShaded((prev) => {
      const next = prev.slice();
      next[i] = !next[i];
      return next;
    });
    setMessage(null);
  }, []);

  function check() {
    if (!task || !figure) return;
    const n = task.target[0];
    const d = task.target[1];
    if (meetsTarget(figure, shaded, n, d)) {
      setStatus('right');
      setMessage(PRAISE[(stepIndex + tries) % PRAISE.length]);
      if (isCheck) setCheckResults((prev) => prev.concat([tries === 0]));
      return;
    }
    const amount = colouredAmount(figure, shaded);
    const tooMuch = amount.coloured * d > n * amount.whole;
    setTries(tries + 1);
    setMessage(`Not quite yet. You have coloured ${colouredFraction(figure, shaded, d)}. We want ${n}/${d}, so colour a little ${tooMuch ? 'less' : 'more'}.`);
  }

  function showMe() {
    if (!task || !figure) return;
    const answer = solveTarget(figure, task.target[0], task.target[1]);
    if (answer) setShaded(answer);
    setStatus('shown');
    setShowWhy(true);
    setMessage("That's okay. Here is one way to do it.");
    if (isCheck) setCheckResults((prev) => prev.concat([false]));
  }

  function next() {
    stop();
    const upcoming = steps[stepIndex + 1];
    if (upcoming && upcoming.type === 'done') {
      let score = 0;
      for (let i = 0; i < checkResults.length; i++) if (checkResults[i]) score += 1;
      saveScore(lesson.id, score, checkCount);
      logContentView('hands_on', lesson.id, true);
    }
    // The next screen starts clean, in the same render as the move.
    setShaded([]);
    setStatus('working');
    setMessage(null);
    setShowWhy(false);
    setTries(0);
    setStepIndex(Math.min(stepIndex + 1, steps.length - 1));
  }

  function toggleSound() {
    const on = !sound;
    setSound(on);
    if (!on) stop();
    try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* not remembered */ }
  }

  // ── Progress ────────────────────────────────────────────────────────────────
  const screensDone = step.type === 'screen' ? step.index : step.type === 'checkIntro' ? teachCount : lesson.screens.length;
  const teachDone = Math.min(screensDone, teachCount);
  const checksDone = Math.max(0, screensDone - teachCount);

  const anyColoured = shaded.some(Boolean);
  const resolved = status !== 'working';

  // On a phone the actions come last in the grid (after Sparky's line), so the
  // explanation sits right under the figure and the fixed bar's spacer ends the page.
  const stageOrder = '[&_[data-stage=footer]]:order-last tab:[&_[data-stage=footer]]:order-none';
  // The figure's box: at least 240px on a phone (every piece is then 48px or more
  // across), growing with the stage on wider screens.
  const figureBox = 'w-[240px] tab:w-[320px] min-[1180px]:w-[340px] lap:w-[400px] max-w-full';

  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <div className="px-3 pt-4 tab:px-0 tab:pt-6 max-w-[1320px] mx-auto">

        {/* ── Top bar: close, the lesson and how far along, sound ── */}
        <div className="flex items-center gap-3 mb-4 tab:mb-5">
          <IconButton href="/learn/hands-on" label="Close the lesson" icon="close" raised />
          <div className="flex-1 min-w-0">
            <p className="hidden tab:block font-display text-title text-ink truncate">{lesson.title}</p>
            <div className="flex items-center gap-3 tab:mt-1">
              <div
                className="flex-1 h-3 ui-meter"
                role="progressbar"
                aria-label="Lesson progress"
                aria-valuemin={0}
                aria-valuemax={lesson.screens.length}
                aria-valuenow={screensDone}
              >
                <div className="h-full bg-success rounded-full transition-[width] duration-300" style={{ width: `${(teachDone / Math.max(1, teachCount)) * 100}%` }} />
              </div>
              <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                {emptyShading(checkCount).map((_, i) => (
                  <span key={i} className={`w-3.5 h-3.5 rounded-full border-2 ${i < checksDone ? 'bg-success border-ink' : 'bg-card border-ink-muted'}`} />
                ))}
              </div>
            </div>
          </div>
          {supported && (
            <IconButton
              onClick={toggleSound}
              pressed={sound}
              icon={sound ? 'sound-on' : 'sound-off'}
              label={sound ? 'Turn Sparky’s voice off' : 'Turn Sparky’s voice on'}
            />
          )}
        </div>

        {/* ── Skill-check pause ── */}
        {step.type === 'checkIntro' && (
          <Card pop tape pad="lg" className="py-10 text-center max-w-[640px] mx-auto">
            <div className="flex justify-center mb-4"><Sparky mood="encouraging" size={96} /></div>
            <p className="font-display text-display text-ink">Skill check</p>
            <p className="text-body text-ink-muted mt-2 max-w-[40ch] mx-auto">
              {checkCount} questions on a new shape. Sparky stays quiet this time, so show what you know.
            </p>
            <div className="mt-6">
              <Button onClick={next} iconEnd="arrow-right" className="min-w-[200px]">Start</Button>
            </div>
          </Card>
        )}

        {/* ── Finish ── */}
        {step.type === 'done' && (
          <LessonDone lesson={lesson} results={checkResults} outOf={checkCount} />
        )}

        {/* ── An explanation screen ── */}
        {screen && screen.kind === 'see' && (
          <div className={stageOrder}>
            <Stage
              sideWidth="narrow"
              stage={
                <Card pop tape pad="none" className="px-4 pt-7 pb-6 tab:px-8 tab:pt-9 tab:pb-8">
                  <p className="text-question tab:text-stage font-bold text-ink max-w-[40ch]"><MathText text={screen.text} /></p>
                  <div className="flex flex-wrap items-end justify-center gap-x-6 gap-y-4 tab:gap-x-10 my-7 tab:my-9">
                    {screen.show.map((item, i) => {
                      const fig = getFigure(item.figure);
                      if (!fig) return null;
                      const marks = emptyShading(fig.pieces.length);
                      for (let k = 0; k < item.shaded.length; k++) marks[item.shaded[k]] = true;
                      const many = screen.show.length > 2;
                      return (
                        <div key={i} className="flex flex-col items-center gap-2">
                          <div className={many ? 'w-[104px] tab:w-[150px] lap:w-[170px]' : 'w-[132px] tab:w-[190px] lap:w-[220px]'}>
                            <PartitionShape figure={fig} shaded={marks} tone={tone} size={many ? 150 : 190} fluid label={`A shape with ${item.label} coloured`} />
                          </div>
                          <p className="text-body tab:text-question font-extrabold text-ink"><MathText text={item.label} /></p>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              }
              footer={
                <ActionBar aria-label="Lesson buttons" className="tab:justify-end">
                  <Button onClick={next} iconEnd="arrow-right" className="flex-1 tab:flex-none tab:min-w-[220px]">Continue</Button>
                </ActionBar>
              }
              side={<SparkySays text={screen.say} />}
            />
          </div>
        )}

        {/* ── A task: colour the shape ── */}
        {task && figure && (
          <div className={stageOrder}>
            <Stage
              sideWidth="narrow"
              stage={
                <Card
                  pop
                  tape
                  pad="none"
                  className={`px-4 pt-7 pb-4 tab:px-8 tab:pt-9 tab:pb-6 transition-[border-color,box-shadow] duration-300 ${
                    status === 'right' ? 'border-success ring-[6px] ring-success-soft' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 flex-wrap">
                    {isCheck ? <Stamp tone="action" tilt={false}>Skill check</Stamp> : null}
                    <p className="flex-1 min-w-[200px] text-question tab:text-stage font-extrabold text-ink"><MathText text={task.prompt} /></p>
                  </div>

                  <div className="flex justify-center my-7 tab:my-9">
                    <div className={figureBox}>
                      <PartitionShape
                        figure={figure}
                        shaded={shaded}
                        tone={tone}
                        size={320}
                        fluid
                        onToggle={resolved ? undefined : toggle}
                        label={`The shape to colour. It has ${figure.pieces.length} parts.`}
                      />
                    </div>
                  </div>

                  <div className="min-h-[48px] flex justify-end">
                    {!resolved && anyColoured && (
                      <button
                        type="button"
                        onClick={() => { setShaded(emptyShading(figure.pieces.length)); setMessage(null); }}
                        className="min-h-[48px] px-3 inline-flex items-center gap-1.5 rounded-control text-label font-extrabold text-ink-muted hover:text-ink [--icon-fill:transparent]"
                      >
                        <Icon name="replay" size={20} />Start over
                      </button>
                    )}
                  </div>
                </Card>
              }
              footer={
                <ActionBar aria-label="Lesson buttons" className="gap-2 tab:gap-3 tab:justify-end">
                  {!resolved && (
                    <>
                      {/* On a phone "Ask Sparky" is an icon button, so the three fit on one row at 320px. */}
                      <span className="tab:hidden">
                        <IconButton label="Ask Sparky" icon="chat" onClick={requestOpenSparky} />
                      </span>
                      <Button variant="secondary" icon="chat" onClick={requestOpenSparky} className="hidden tab:inline-flex">Ask Sparky</Button>
                      <Button variant="secondary" onClick={showMe} className="whitespace-nowrap">I don&apos;t know</Button>
                      <Button onClick={check} disabled={!anyColoured} className="flex-1 tab:flex-none tab:min-w-[180px]">Check</Button>
                    </>
                  )}
                  {resolved && (
                    <>
                      {!showWhy && <Button variant="secondary" onClick={() => setShowWhy(true)}>Why?</Button>}
                      <Button variant="good" onClick={next} iconEnd="arrow-right" className="flex-1 tab:flex-none tab:min-w-[200px]">Continue</Button>
                    </>
                  )}
                </ActionBar>
              }
              side={
                <div aria-live="polite" className="space-y-3">
                  {message ? (
                    <SparkySays text={message} mood={status === 'right' ? 'celebrating' : 'encouraging'} />
                  ) : screen && screen.kind === 'do' ? (
                    <SparkySays text={screen.say} />
                  ) : null}
                  {showWhy && (
                    <p className="bg-card border-2 border-line rounded-control px-4 py-3 text-body text-ink" role="note">
                      <MathText text={task.why} />
                    </p>
                  )}
                </div>
              }
            />
          </div>
        )}
      </div>
    </WidePage>
  );
}

function SparkySays({ text, mood = 'happy' }: { text: string; mood?: 'happy' | 'encouraging' | 'celebrating' }) {
  return (
    <div className="flex items-end gap-3">
      <div className="shrink-0"><Sparky mood={mood} size={56} /></div>
      <p className="flex-1 min-w-0 bg-card border-2 border-ink rounded-card rounded-bl-note px-4 py-3 text-body font-bold text-ink shadow-hard-sm">
        <MathText text={text} />
      </p>
    </div>
  );
}

function LessonDone({ lesson, results, outOf }: { lesson: HandsOnLesson; results: boolean[]; outOf: number }) {
  let score = 0;
  for (let i = 0; i < results.length; i++) if (results[i]) score += 1;
  const nextId = nextLessonId(lesson.id);
  const all = score === outOf;
  return (
    <Card pop tape pad="lg" className="py-10 text-center max-w-[640px] mx-auto">
      <div className="flex justify-center mb-4"><Sparky mood="celebrating" size={104} /></div>
      <p className="font-display text-display text-ink">Lesson complete!</p>
      <p className="text-body text-ink-muted mt-1">{lesson.title}</p>
      <div className="inline-flex items-baseline gap-1 bg-soft border-2 border-ink rounded-tile px-6 py-4 mt-6 shadow-hard-sm">
        <span className="font-display text-display text-ink">{score}</span>
        <span className="font-display text-heading text-ink-muted">/ {outOf}</span>
      </div>
      <p className="text-label text-ink-muted mt-3 max-w-[40ch] mx-auto">
        {all ? 'Every skill-check question right on the first try.' : 'Skill-check questions right on the first try. Have another go any time.'}
      </p>
      <div className="flex flex-col gap-3 mt-7 max-w-[320px] mx-auto">
        {nextId && (
          <Button href={`/learn/hands-on/${nextId}`} iconEnd="arrow-right" full>Next lesson</Button>
        )}
        <Button href="/learn/hands-on" variant={nextId ? 'secondary' : 'primary'} full>All hands-on lessons</Button>
      </div>
    </Card>
  );
}
