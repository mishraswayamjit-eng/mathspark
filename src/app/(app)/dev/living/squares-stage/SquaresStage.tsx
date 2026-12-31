'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { cursorsOf } from '@/lib/living/scene';
import type { SquareAsk, SquareScene } from '@/lib/living/squares/types';
import SquareBoard from '@/components/living/squares/SquareBoard';

export interface StageEntry {
  id: string;
  label: string;
  scene: SquareScene;
}

/** Steps one lesson's scene through its moves, drawn in every box at once. */
export default function SquaresStage({ entries, boxes, startAt, startMove }: { entries: StageEntry[]; boxes: Array<[number, number]>; startAt: number; startMove: number }) {
  const [i, setI] = useState(Math.max(0, Math.min(entries.length - 1, startAt)));
  const entry = entries[i];
  const cursors = useMemo(() => cursorsOf(entry.scene), [entry]);
  const [at, setAt] = useState(() => (startMove < 0 ? cursors.length - 1 : Math.min(startMove, cursors.length - 1)));
  const [animate, setAnimate] = useState(false);
  const [miss, setMiss] = useState<number | null>(null);
  const [key, setKey] = useState(0);
  const move = Math.max(0, Math.min(cursors.length - 1, at));
  const cursor = cursors[move];
  const frame = entry.scene.lines[cursor.line]?.frames[cursor.frame];
  const nextCursor = cursors[move + 1];
  const nextFrame = nextCursor ? entry.scene.lines[nextCursor.line]?.frames[nextCursor.frame] : undefined;
  const ask = nextFrame?.ask as SquareAsk | undefined;

  const go = (to: number, play: boolean) => {
    setAt(Math.max(0, Math.min(cursors.length - 1, to)));
    setAnimate(play);
    setMiss(null);
    setKey((k) => k + 1);
  };
  const pick = (n: number) => {
    setI(n);
    setAt(cursorsOf(entries[n].scene).length - 1);
    setAnimate(false);
    setMiss(null);
    setKey((k) => k + 1);
  };
  const button = 'min-h-[48px] rounded-xl border-2 border-line bg-card px-3 font-bold active:scale-[0.98] transition-transform';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="font-bold" htmlFor="squares-lesson">Lesson</label>
        <select id="squares-lesson" className="min-h-[48px] rounded-xl border-2 border-line bg-card px-2" value={i} onChange={(e) => pick(Number(e.target.value))}>
          {entries.map((e, n) => <option key={e.id} value={n}>{e.label}</option>)}
        </select>
        <button type="button" className={button} onClick={() => go(move - 1, false)} disabled={move === 0}>Back</button>
        <button type="button" className={button} onClick={() => go(move + 1, true)} disabled={move >= cursors.length - 1}>Next</button>
        <button type="button" className={button} onClick={() => go(0, false)}>Start</button>
        <button type="button" className={button} onClick={() => go(cursors.length - 1, false)}>End</button>
        {ask?.shows && Object.keys(ask.shows).map((c) => (
          <button key={c} type="button" className={button} onClick={() => { setMiss(Number(c)); setKey((k) => k + 1); }}>
            Miss: {ask.choices[Number(c)]}
          </button>
        ))}
      </div>
      <p className="text-body" data-stage-info="">
        <b>{entry.id}</b>: {entry.scene.title}. Move <span data-move="">{move}</span> of <span data-moves="">{cursors.length - 1}</span>.
      </p>
      <p className="text-body text-ink-muted">{frame?.say}</p>
      {boxes.map(([w, h]) => (
        <section key={w + 'x' + h} className="space-y-1">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          <div
            data-board-box=""
            className="rounded-card border-2 border-line bg-canvas"
            style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}
          >
            <SquareBoard
              scene={entry.scene}
              cursor={cursor}
              cursorKey={key}
              animate={animate}
              reducedMotion={false}
              miss={miss !== null && ask && nextCursor ? { ask, choice: miss, next: nextCursor, key } : null}
              size={w >= 480 ? 'tall' : 'compact'}
            />
          </div>
        </section>
      ))}
    </div>
  );
}
