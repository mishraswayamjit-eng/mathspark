'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { allCursors, type FlowScene } from '@/lib/living/flow';
import FlowBoard from './FlowBoard';

/**
 * The developer story for the equations board (/dev/living/flow-stage): one scene drawn in
 * boxes of three stage sizes at once, stepped with Back and Next, or every move at once.
 * Each box sets --board-w and --board-h as the lesson player's BoardBox does, inside
 * data-stage="stage" as on the lesson page (src/components/ui/Stage.tsx). No database, no
 * player, no speech. Drawn only in the browser, as the player draws the board (its own
 * <style> text does not survive server rendering unchanged).
 */
export default function FlowStory({ scene, start, boxes, every }: { scene: FlowScene; start: number; boxes: Array<[number, number]>; every?: boolean }) {
  const cursors = allCursors(scene);
  const [at, setAt] = useState(Math.max(0, Math.min(cursors.length - 1, start)));
  const [key, setKey] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  const box = (w: number, h: number, i: number, still: boolean) => (
    <div key={w + 'x' + h} data-board-box="" data-size={`${w}x${h}`} className="rounded-card border-2 border-line bg-canvas"
      style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}>
      {/* As BoardBox does: compact below 560px wide (a phone), tall above. */}
      <FlowBoard scene={scene} cursor={cursors[i]} cursorKey={still ? i : key} animate={!still && animate} reducedMotion={still} lopsided={null} size={w < 560 ? 'compact' : 'tall'} />
    </div>
  );
  if (every) {
    return (
      <div className="space-y-6" data-stage="stage">
        {cursors.map((c, i) => (
          <div key={i} data-step={i} className="space-y-1">
            <p className="text-caption font-bold text-ink-muted">Move {i}: {scene.lines[c.line].frames[c.frame].say}</p>
            <div className="flex flex-wrap items-start gap-3">{boxes.map(([w, h]) => box(w, h, i, true))}</div>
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
    <div className="space-y-4" data-stage="stage">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="min-h-[48px] rounded-xl border-2 border-line bg-card px-4 font-bold" onClick={() => go(at - 1, false)} disabled={at === 0}>
          Back
        </button>
        <button type="button" data-next="" className="min-h-[48px] rounded-xl bg-action px-4 font-bold text-white" onClick={() => go(at + 1, true)} disabled={at === cursors.length - 1}>
          Next
        </button>
        <span className="text-body font-bold" data-at={at}>
          Move {at} of {cursors.length - 1}
        </span>
      </div>
      <p className="max-w-3xl text-body text-ink">{frame?.say}</p>
      {frame?.ask && <p className="max-w-3xl text-body font-bold text-ink">Turn: {frame.ask.prompt} ({frame.ask.choices.join(' / ')})</p>}
      {boxes.map(([w, h]) => (
        <section key={w + 'x' + h} className="space-y-1">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          {box(w, h, at, false)}
        </section>
      ))}
    </div>
  );
}
