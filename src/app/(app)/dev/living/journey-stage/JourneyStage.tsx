'use client';

import { useState, type CSSProperties } from 'react';
import JourneyBoard from '@/components/living/journey/JourneyBoard';
import { cursorsOf } from '@/lib/living/scene';
import type { StoryItem } from './page';

/** Each scene in boxes of the given sizes, all on the same move, with buttons to step. */
export default function JourneyStage({ items, boxes, at }: { items: StoryItem[]; boxes: Array<[number, number]>; at: number | null }) {
  return (
    <>
      {items.map((item) => <Story key={item.id} item={item} boxes={boxes} at={at} />)}
    </>
  );
}

function Story({ item, boxes, at }: { item: StoryItem; boxes: Array<[number, number]>; at: number | null }) {
  const scene = item.scene;
  const cursors = scene ? cursorsOf(scene) : [];
  const last = Math.max(0, cursors.length - 1);
  const [step, setStep] = useState(at === null ? last : Math.max(0, Math.min(last, at)));
  if (!scene) {
    return (
      <section data-story={item.id} className="space-y-1">
        <p className="text-body font-bold">{item.id}: no journey scene</p>
        <p className="text-caption text-ink-muted">{item.question}</p>
      </section>
    );
  }
  const frames = scene.lines.flatMap((l) => l.frames);
  const frame = frames[step];
  return (
    <section data-story={item.id} className="space-y-2">
      <p className="text-body font-bold">{item.id}: {scene.title}</p>
      <p className="text-caption text-ink-muted">{item.question} (key {item.keyed})</p>
      <div className="flex items-center gap-3">
        <button type="button" data-prev="" className="min-h-[48px] rounded-control border-2 border-line px-4 font-bold" onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</button>
        <button type="button" data-next="" className="min-h-[48px] rounded-control border-2 border-line px-4 font-bold" onClick={() => setStep((s) => Math.min(last, s + 1))}>Next</button>
        <span data-step={step} className="text-body font-bold">Move {step} of {last}</span>
      </div>
      <p data-say="" className="text-body">{frame?.say}</p>
      <div className="flex flex-wrap items-start gap-6">
        {boxes.map(([w, h]) => (
          <div key={w + 'x' + h} className="space-y-1">
            <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
            <div
              data-board-box=""
              data-box={`${w}x${h}`}
              className="rounded-card border-2 border-line bg-canvas"
              style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}
            >
              <JourneyBoard
                scene={scene}
                cursor={cursors[step]}
                cursorKey={step}
                animate={false}
                reducedMotion
                miss={null}
                size={w >= 560 ? 'tall' : 'compact'}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
