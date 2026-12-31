'use client';

import { useState, type CSSProperties } from 'react';
import { cursorsOf } from '@/lib/living/scene';
import type { GeoScene } from '@/lib/living/geometry/types';
import GeometryBoard from './GeometryBoard';

/**
 * The developer story for the geometry board (/dev/living/geometry-stage): one scene drawn in
 * boxes of three stage sizes at once, stepped with Back and Next. Each box sets --board-w and
 * --board-h, inside data-stage="stage", as the lesson player does. No database, no player, no speech.
 */
export default function GeometryStory({ scene, start, boxes, every }: { scene: GeoScene; start: number; boxes: Array<[number, number]>; every?: boolean }) {
  const cursors = cursorsOf(scene);
  const [at, setAt] = useState(Math.max(0, Math.min(cursors.length - 1, start)));
  const [key, setKey] = useState(0);
  const [animate, setAnimate] = useState(false);
  if (every) {
    // Every move at once, drawn still (for checking a whole scene in one page).
    return (
      <div className="space-y-6">
        {cursors.map((c, i) => (
          <div key={i} data-step={i} className="space-y-1">
            <p className="text-caption font-bold text-ink-muted">Move {i}</p>
            {boxes.map(([w, h]) => (
              <div key={w + 'x' + h} data-board-box="" data-stage="stage" data-size={`${w}x${h}`} className="rounded-card border-2 border-line bg-canvas"
                style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}>
                <GeometryBoard scene={scene} cursor={c} cursorKey={i} animate={false} reducedMotion miss={null} size="tall" />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }
  const go = (to: number, play: boolean) => {
    setAt(Math.max(0, Math.min(cursors.length - 1, to)));
    setAnimate(play);
    setKey((k) => k + 1);
  };
  const cursor = cursors[at];
  const frame = scene.lines[cursor.line]?.frames[cursor.frame];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="min-h-[48px] rounded-xl border-2 border-line bg-card px-4 font-bold" onClick={() => go(at - 1, false)} disabled={at === 0}>
          Back
        </button>
        <button type="button" data-next="" className="min-h-[48px] rounded-xl bg-action px-4 font-bold text-white" onClick={() => go(at + 1, true)} disabled={at === cursors.length - 1}>
          Next
        </button>
        <span className="text-body font-bold" data-at={at}>
          Move {at} of {cursors.length - 1} ({scene.lines[cursor.line]?.work?.kind ?? 'stage'})
        </span>
      </div>
      <p className="max-w-3xl text-body text-ink">{frame?.say}</p>
      {frame?.ask && <p className="max-w-3xl text-body font-bold text-ink">Turn: {frame.ask.prompt} ({frame.ask.choices.join(' / ')})</p>}
      {boxes.map(([w, h]) => (
        <section key={w + 'x' + h} className="space-y-1">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          <div
            data-board-box="" data-stage="stage"
            data-size={`${w}x${h}`}
            className="rounded-card border-2 border-line bg-canvas"
            style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}
          >
            <GeometryBoard scene={scene} cursor={cursor} cursorKey={key} animate={animate} reducedMotion={false} miss={null} size="tall" />
          </div>
        </section>
      ))}
    </div>
  );
}
