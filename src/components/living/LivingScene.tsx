'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import LivingEquation, { MORPH_MS, type MorphLinks } from './LivingEquation';
import BalanceScale, { type ScaleMotion } from './BalanceScale';
import { useTutorVoice } from '@/hooks/useTutorVoice';
import { toSpeech } from '@/lib/speech/mathToSpeech';
import { GAP_MS, praiseLine, sayMs } from '@/components/teach/player/timing';
import type { Scene } from '@/lib/living/types';

/**
 * Plays a Living Maths scene: Sparky says each step while the equation moves
 * and the balance responds; at a child's turn it stops and waits for a tap.
 * A choice that doesn't work is shown by what happens (the balance tips) and a
 * gentle line, then the scene carries on. Nothing here is graded or saved.
 */

type Phase = 'ready' | 'playing' | 'arc' | 'asking' | 'reply' | 'paused' | 'done';

interface View {
  index: number;
  links: MorphLinks | null;
  key: number;
}

function sides(text: string): [string, string] {
  const [l, r] = text.split('=');
  return [(l ?? '').trim(), (r ?? '').trim()];
}

export default function LivingScene({ scene, reducedMotion }: { scene: Scene; reducedMotion: boolean }) {
  const steps = scene.steps;
  const voice = useTutorVoice();
  const [view, setView] = useState<View>({ index: 0, links: null, key: 0 });
  const [phase, setPhase] = useState<Phase>('ready');
  const [arc, setArc] = useState<{ from: string; to: string[] } | null>(null);
  const [caption, setCaption] = useState(steps[0].say);
  const [scale, setScale] = useState<{ motion: ScaleMotion; key: number }>({ motion: { kind: 'still' }, key: 0 });
  const [picked, setPicked] = useState<number | null>(null);

  const indexRef = useRef(0);
  const keyRef = useRef(0);
  const turnRef = useRef(0);
  const timers = useRef<number[]>([]);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const after = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const speak = (line: string) => {
    setCaption(line);
    voiceRef.current.say(line);
  };
  const moveScale = (motion: ScaleMotion) => setScale((s) => ({ motion, key: s.key + 1 }));

  useEffect(() => () => { clearTimers(); voiceRef.current.stop(); }, []);

  // `show` and `advance` call each other through timers, so they read state through refs.
  const advanceRef = useRef<(i: number) => void>(() => {});

  const show = useCallback((i: number, animate: boolean, carryOn: boolean) => {
    const step = steps[i];
    indexRef.current = i;
    keyRef.current += 1;
    setView({
      index: i,
      key: keyRef.current,
      links: animate ? { from: step.from, into: step.into, flips: step.flips } : null,
    });
    setArc(null);
    setPicked(null);
    if (animate && step.scale === 'settle') moveScale({ kind: 'settle' });
    speak(step.say);
    if (!carryOn) return;
    setPhase('playing');
    const ms = Math.max(sayMs(step.say), animate && !reducedMotion ? MORPH_MS : 0) + GAP_MS;
    after(ms, () => advanceRef.current(i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps, reducedMotion]);

  advanceRef.current = (i: number) => {
    const n = i + 1;
    if (n >= steps.length) {
      setPhase('done');
      return;
    }
    const step = steps[n];
    const go = () => {
      if (step.ask) {
        setPhase('asking');
        setCaption(step.ask.prompt);
        voiceRef.current.say(toSpeech(step.ask.prompt));
      } else {
        show(n, true, true);
      }
    };
    if (step.arc) {
      setArc(step.arc);
      setPhase('arc');
      after(reducedMotion ? 300 : 1200, go);
    } else {
      go();
    }
  };

  const choose = (c: number) => {
    const n = indexRef.current + 1;
    const ask = steps[n]?.ask;
    if (!ask || phase !== 'asking') return;
    setPicked(c);
    if (c === ask.answer) {
      const line = praiseLine(turnRef.current++);
      speak(line);
      setPhase('reply');
      after(sayMs(line) * 0.6, () => show(n, true, true));
      return;
    }
    const drops = ask.tips?.[c];
    if (drops) moveScale({ kind: 'tip', drops });
    const reply = ask.replies?.[c] ?? ask.ifNot;
    speak(reply);
    setPhase('reply');
    after(sayMs(reply) + GAP_MS, () => {
      if (drops) moveScale({ kind: 'level' });
      after(drops ? 1000 : 0, () => show(n, true, true));
    });
  };

  const start = () => {
    clearTimers();
    moveScale({ kind: 'level' });
    show(0, false, true);
  };
  const pause = () => {
    clearTimers();
    voice.stop();
    setPhase('paused');
  };
  const resume = () => {
    clearTimers();
    show(indexRef.current, false, true);
  };
  const back = () => {
    clearTimers();
    voice.stop();
    moveScale({ kind: 'level' });
    show(Math.max(0, indexRef.current - 1), false, false);
    setPhase('paused');
  };

  const step = steps[view.index];
  const nextAsk = phase === 'asking' || (phase === 'reply' && picked !== null) ? steps[view.index + 1]?.ask : undefined;
  const [left, right] = sides(step.text);

  return (
    <div className="flex flex-col gap-4">
      <div className="ui-card overflow-hidden p-0">
        <div className="bg-canvas px-2">
          <LivingEquation
            tokens={step.tokens}
            stepKey={view.key}
            links={view.links}
            focus={phase === 'ready' ? undefined : step.focus}
            arc={arc}
            ring={step.ring}
            reducedMotion={reducedMotion}
          />
        </div>
        <div className="border-t border-line bg-card px-4 pt-3 pb-2">
          <BalanceScale left={left} right={right} motion={scale.motion} motionKey={scale.key} reducedMotion={reducedMotion} />
        </div>
      </div>

      <p className="min-h-[3.5rem] rounded-2xl bg-soft px-4 py-3 text-ink text-base leading-snug" aria-live="polite">
        <span aria-hidden="true">⚡ </span>{caption}
      </p>

      {nextAsk && (
        <div className="grid gap-2" role="group" aria-label={nextAsk.prompt}>
          {nextAsk.choices.map((choice, c) => {
            const isPicked = picked === c;
            const works = c === nextAsk.answer;
            const tone = !isPicked ? 'bg-card border-line' : works ? 'bg-success-soft border-success' : 'bg-retry-soft border-retry';
            return (
              <button
                key={choice}
                type="button"
                onClick={() => choose(c)}
                disabled={phase !== 'asking'}
                className={`ui-btn min-h-[48px] w-full border-2 ${tone} text-ink font-display text-lg active:scale-[0.98] transition-transform`}
              >
                {choice}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-center gap-2">
        {phase === 'ready' && (
          <button type="button" onClick={start} className="ui-btn ui-btn-primary min-h-[48px] px-8 text-lg">
            ▶ Play
          </button>
        )}
        {(phase === 'playing' || phase === 'arc') && (
          <button type="button" onClick={pause} className="ui-btn min-h-[48px] px-6 border-2 border-line bg-card text-ink">
            ❚❚ Pause
          </button>
        )}
        {phase === 'paused' && (
          <button type="button" onClick={resume} className="ui-btn ui-btn-primary min-h-[48px] px-6">
            ▶ Carry on
          </button>
        )}
        {phase !== 'ready' && view.index > 0 && phase !== 'asking' && phase !== 'reply' && (
          <button type="button" onClick={back} className="ui-btn min-h-[48px] px-4 border-2 border-line bg-card text-ink" aria-label="Back one step">
            ◀ Back
          </button>
        )}
        {phase === 'done' && (
          <button type="button" onClick={start} className="ui-btn ui-btn-primary min-h-[48px] px-6">
            ↺ Watch again
          </button>
        )}
        <button
          type="button"
          onClick={() => voice.setEnabled(!voice.enabled)}
          className="ui-btn min-h-[48px] min-w-[48px] border-2 border-line bg-card text-ink"
          aria-label={voice.enabled ? 'Turn the voice off' : 'Turn the voice on'}
        >
          <span aria-hidden="true">{voice.enabled ? '🔊' : '🔇'}</span>
        </button>
      </div>
      <p className="text-center text-xs text-ink-muted">
        Step {view.index + 1} of {steps.length}
      </p>
    </div>
  );
}
