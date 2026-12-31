import { readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { teachFor } from '@/lib/teach/lookup';
import { cursorsOf } from '@/lib/living/scene';
import { ledgerFromLesson, whyNotLedger } from '@/lib/living/ledger';
import LedgerBoard from '@/components/living/ledger/LedgerBoard';

/**
 * Developer story page for the money ledger board, with no database and no player: each
 * shape the ledger draws, one move at a time, in three boxes (phone, tablet, laptop), each
 * box setting --board-w and --board-h as the lesson player's BoardBox does.
 *
 *   /dev/living/ledger-stage?shape=<n>&at=<move>
 *   /dev/living/ledger-stage?id=<question id>&node=<chapter>&at=<move>   (any question)
 *   add &every=1 for every move at once (for checking a whole scene in one page)
 *
 * Closed in production unless unlocked (the /dev layout).
 */

const SHAPES: Array<{ name: string; id: string; node: string }> = [
  { name: 'Profit from two prices', id: 'G5A_PROFITLOSS_001', node: 'gr5_profitloss' },
  { name: 'Selling price from a loss', id: 'G5A_PROFITLOSS_004', node: 'gr5_profitloss' },
  { name: 'Cost price from a loss', id: 'G5A_PROFITLOSS_006', node: 'gr5_profitloss' },
  { name: 'Stall: items and a count', id: 'AIGEN_grade5_5887181f-13ce-4930-b289-b05daac11269', node: 'gr5_profitloss' },
  { name: 'Stall: one item at two prices', id: 'AIGEN_grade5_476ac6ba-4ad0-44ee-8aef-8f33382e2ac3', node: 'gr5_profitloss' },
  { name: 'Stall: thin parts, values under the bar', id: 'AIGEN_grade5_179ea186-fd7e-4b56-9945-0b0aa83d8652', node: 'gr5_profitloss' },
  { name: 'Many deals', id: 'EXT_G5_FP_2020_012', node: 'gr5_profitloss' },
  { name: 'One item times a count', id: 'AIGEN_grade5_a7e98512-d056-4594-b61d-175eac6373cd', node: 'gr5_profitloss' },
  { name: 'Per cent: cut into parts', id: 'EXT_G5_FP_2021_002', node: 'gr5_profitloss' },
  { name: 'Per cent: a third', id: 'AIGEN_grade5_0b7c7609-4d5f-4e77-8737-0ce08ee5129f', node: 'gr5_profitloss' },
  { name: 'Per cent: 1% card', id: 'EXT_G5_FP_2022_011', node: 'gr5_profitloss' },
  { name: 'Discount per cent', id: 'EXT_G5_FP_2016_032', node: 'gr5_percentage' },
  { name: 'Hands back to the lesson', id: 'AIGEN_grade5_6e6134ea-e247-49e9-8b73-db97bef7537b', node: 'gr5_profitloss' },
];

const BOXES: Array<[number, number]> = [[340, 288], [600, 400], [830, 530]];

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function keyedFor(id: string, node: string): string {
  const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankRow[];
  const row = rows.find((r) => r.id === id);
  if (!row) return '';
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function LedgerStagePage({ searchParams }: { searchParams: { shape?: string; at?: string; id?: string; node?: string; every?: string } }) {
  const n = Math.max(0, Math.min(SHAPES.length - 1, Number(searchParams.shape ?? 0) || 0));
  const shape = searchParams.id ? { name: 'Question', id: searchParams.id, node: searchParams.node ?? 'gr5_profitloss' } : SHAPES[n];
  const self = searchParams.id ? `id=${encodeURIComponent(shape.id)}&node=${shape.node}` : `shape=${n}`;
  const script = teachFor(shape.id);
  const keyed = keyedFor(shape.id, shape.node);
  const lesson = script ? ledgerFromLesson(shape.id, script.beats, keyed, shape.node) : null;
  const picker = (
    <nav className="flex flex-wrap gap-2">
      {SHAPES.map((s, i) => (
        <Link key={s.id} href={`/dev/living/ledger-stage?shape=${i}`}
          className={`rounded-full border-2 px-3 py-1 text-label font-bold ${i === n ? 'border-line-strong bg-soft' : 'border-line bg-card'}`}>
          {s.name}
        </Link>
      ))}
    </nav>
  );
  if (!lesson) {
    const why = script ? whyNotLedger(shape.id, script.beats, keyed, shape.node) : 'no lesson';
    return <main data-wide="" className="space-y-4 p-4 text-ink">{picker}<p className="text-body">No ledger scene for {shape.id}: {why}</p></main>;
  }
  const scene = lesson.scene;
  const cursors = cursorsOf(scene);
  const at = Math.max(0, Math.min(cursors.length - 1, searchParams.at !== undefined ? Number(searchParams.at) : cursors.length - 1));
  const frame = scene.lines[cursors[at].line].frames[cursors[at].frame];
  if (searchParams.every === '1') {
    return (
      <main data-wide="" className="space-y-4 p-4 text-ink">
        <p className="text-body font-bold">{shape.id}: every move</p>
        {cursors.map((c, i) => (
          <section key={i} data-every={i} className="space-y-1">
            <p className="text-caption font-bold text-ink-muted">Move {i}</p>
            {BOXES.map(([w, h]) => (
              <div key={`${w}x${h}`} data-board-box="" data-box={`${w}x${h}`} className="rounded-card border-2 border-line bg-canvas"
                style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}>
                <LedgerBoard scene={scene} cursor={c} cursorKey={i} animate={false} reducedMotion miss={null} size={w >= 560 ? 'tall' : 'compact'} />
              </div>
            ))}
          </section>
        ))}
      </main>
    );
  }

  return (
    <main data-wide="" className="space-y-4 p-4 text-ink">
      {picker}
      <p className="text-body font-bold">{shape.name}: {shape.id} (keyed {keyed}), move {at} of {cursors.length - 1}</p>
      <nav className="flex flex-wrap gap-1" aria-label="Moves">
        {cursors.map((_, i) => (
          <Link key={i} href={`/dev/living/ledger-stage?${self}&at=${i}`} data-step={i}
            className={`min-w-[2.5rem] rounded-lg border-2 px-2 py-1 text-center text-label font-bold ${i === at ? 'border-line-strong bg-soft' : 'border-line bg-card'}`}>
            {i}
          </Link>
        ))}
      </nav>
      <p className="text-body">{frame.say}</p>
      {BOXES.map(([w, h]) => (
        <section key={`${w}x${h}`} className="max-w-full space-y-1 overflow-x-auto">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          <div data-board-box="" data-box={`${w}x${h}`} className="rounded-card border-2 border-line bg-canvas"
            style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}>
            <LedgerBoard scene={scene} cursor={cursors[at]} cursorKey={at} animate={false} reducedMotion miss={null} size={w >= 560 ? 'tall' : 'compact'} />
          </div>
        </section>
      ))}
    </main>
  );
}
