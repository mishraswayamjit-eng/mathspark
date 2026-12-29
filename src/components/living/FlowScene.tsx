'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FlowBoard, { frameMs, type Lopsided } from './FlowBoard';
import { useTutorVoice } from '@/hooks/useTutorVoice';
import { toSpeech } from '@/lib/speech/mathToSpeech';
import { GAP_MS, praiseLine, sayMs } from '@/components/teach/player/timing';
import BoardBox from '@/components/teach/player/BoardBox';
import { allCursors, splitSides, type FlowScene as Scene } from '@/lib/living/flow';

/**
 * Plays a flow-down Living Maths scene (version 2): Sparky says each phrase
 * while one move happens on the board. At a child's turn it stops and waits for
 * a tap. A choice that changes only one side shows what it would do (a note on
 * that side, and the equals sign turning into ≠), then a gentle line, then the
 * scene carries on. Nothing here is graded or saved.
 *
 * The board sits in a BoardBox; the sizing contract is at the top of ./LivingScene.tsx.
 */

type Phase = 'ready' | 'playing' | 'asking' | 'reply' | 'paused' | 'done';

interface View {
  index: number;
  key: number;
  animate: boolean;
}

export default function FlowScene({ scene, reducedMotion }: { scene: Scene; reducedMotion: boolean }) {
  const cursors = useMemo(() => allCursors(scene), [scene]);
  const voice = useTutorVoice();
  const [view, setView] = useState<View>({ index: 0, key: 0, animate: false });
  const [phase, setPhase] = useState<Phase>('ready');
  const [caption, setCaption] = useState(scene.lines[0].frames[0].say);
  const [picked, setPicked] = useState<number | null>(null);
  const [lopsided, setLopsided] = useState<Lopsided | null>(null);

  const indexRef = useRef(0);
  const keyRef = useRef(0);
  const turnRef = useRef(0);
  const timers = useRef<number[]>([]);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const frameAt = (i: number) => {
    const c = cursors[i];
    return scene.lines[c.line].frames[c.frame];
  };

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

  useEffect(() => () => { clearTimers(); voiceRef.current.stop(); }, []);

  const advanceRef = useRef<(i: number) => void>(() => {});

  const show = useCallback((i: number, animate: boolean, carryOn: boolean) => {
    const frame = frameAt(i);
    indexRef.current = i;
    keyRef.current += 1;
    setView({ index: i, key: keyRef.current, animate });
    setPicked(null);
    setLopsided(null);
    speak(frame.say);
    if (!carryOn) return;
    setPhase('playing');
    const ms = Math.max(sayMs(frame.say), animate && !reducedMotion ? frameMs(scene, cursors[i]) : 0) + GAP_MS;
    after(ms, () => advanceRef.current(i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, cursors, reducedMotion]);

  advanceRef.current = (i: number) => {
    const n = i + 1;
    if (n >= cursors.length) {
      setPhase('done');
      return;
    }
    const ask = frameAt(n).ask;
    if (ask) {
      setPhase('asking');
      setCaption(ask.prompt);
      voiceRef.current.say(toSpeech(ask.prompt));
    } else {
      show(n, true, true);
    }
  };

  const choose = (c: number) => {
    const n = indexRef.current + 1;
    const ask = cursors[n] ? frameAt(n).ask : undefined;
    if (!ask || phase !== 'asking') return;
    setPicked(c);
    if (c === ask.answer) {
      const line = praiseLine(turnRef.current++);
      speak(line);
      setPhase('reply');
      after(sayMs(line) * 0.6, () => show(n, true, true));
      return;
    }
    // Show what this choice would do: a note on one side only, so the sides stop being equal.
    const one = ask.lopsided?.[c];
    const onLine = cursors[n].line - 1;
    if (one && onLine >= 0) {
      const side = splitSides(scene.lines[onLine].tokens)[one.side];
      const at = side[0]?.id;
      if (at) setLopsided({ line: onLine, at, text: one.text, key: Date.now() });
    }
    const reply = ask.replies?.[c] ?? ask.ifNot;
    speak(reply);
    setPhase('reply');
    after(sayMs(reply) + GAP_MS, () => {
      setLopsided(null);
      after(one ? 500 : 0, () => show(n, true, true));
    });
  };

  const start = () => {
    clearTimers();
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
    show(Math.max(0, indexRef.current - 1), false, false);
    setPhase('paused');
  };

  const nextAsk = phase === 'asking' || (phase === 'reply' && picked !== null)
    ? cursors[view.index + 1] && frameAt(view.index + 1).ask
    : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="ui-card overflow-hidden bg-canvas p-0">
        <BoardBox board="flow" layout="column">
          {() => (
            <FlowBoard
              scene={scene}
              cursor={cursors[view.index]}
              cursorKey={view.key}
              animate={view.animate}
              reducedMotion={reducedMotion}
              lopsided={lopsided}
            />
          )}
        </BoardBox>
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
        {phase === 'playing' && (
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
        Move {view.index + 1} of {cursors.length}
      </p>
    </div>
  );
}
