'use client';

/**
 * The counting story page's player: Back and Next step the scene in place, with the moves
 * played (or simply shown, with reduced motion), in every box at once.
 */

import { useEffect, useState, type CSSProperties } from 'react';
import CountingBoard from '@/components/living/counting/CountingBoard';
import { cursorsOf } from '@/lib/living/scene';
import type { LivingBoardProps } from '@/components/living/boardViews';
import type { CountScene } from '@/lib/living/counting/types';

interface Props {
  scene: CountScene;
  start: number;
  boxes: number[][];
  miss: LivingBoardProps['miss'];
}

export default function Player({ scene, start, boxes, miss }: Props) {
  const cursors = cursorsOf(scene);
  const [at, setAt] = useState(start);
  const [key, setKey] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  }, []);
  const go = (n: number, play: boolean) => {
    setAt(Math.max(0, Math.min(cursors.length - 1, n)));
    setAnimate(play);
    setKey((k) => k + 1);
  };
  const frame = scene.lines[cursors[at].line].frames[cursors[at].frame];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" data-play="back" onClick={() => go(at - 1, false)} className="min-h-12 rounded-lg border-2 border-line px-4 text-body font-bold">Back</button>
        <button type="button" data-play="next" onClick={() => go(at + 1, true)} className="min-h-12 rounded-lg border-2 border-action px-4 text-body font-bold text-action">Next</button>
        <button type="button" onClick={() => go(0, false)} className="min-h-12 rounded-lg border-2 border-line px-4 text-body font-bold">Start again</button>
        <span className="text-body font-bold text-ink-muted">Move {at} of {cursors.length - 1}</span>
      </div>
      <p className="max-w-3xl text-body">{frame.say}</p>
      {boxes.map(([w, h]) => (
        <section key={w + 'x' + h} className="max-w-full space-y-1 overflow-x-auto">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          <div
            data-board-box=""
            className="rounded-card border-2 border-line bg-canvas"
            style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}
          >
            <CountingBoard
              scene={scene}
              cursor={cursors[at]}
              cursorKey={key}
              animate={animate}
              reducedMotion={reduced}
              miss={at === start ? miss : null}
              size={w >= 560 ? 'tall' : 'compact'}
            />
          </div>
        </section>
      ))}
    </div>
  );
}
