import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { countingLogic } from '@/lib/living/counting/logic';
import { cursorsOf } from '@/lib/living/scene';
import type { CountAsk, CountScene } from '@/lib/living/counting/types';
import Player from './Player';

/**
 * Developer story page for the counting boxes board, with no database and no player: one
 * move of a lesson's scene drawn in boxes of given sizes, each box setting --board-w and
 * --board-h as the lesson player's BoardBox does.
 *
 *   /dev/living/counting-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530&miss=1
 *
 * `at` counts the scene's moves from 0 (default: the last move). `miss=1` draws what the
 * first choice that misses would show, when the next move asks a question. Closed in
 * production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

/** One question per picture, for the links at the top. */
const SHAPES: Array<[string, string]> = [
  ['PH3_EXT_G5_WS_01_014_03_b', 'Range: odd, runs of ten'],
  ['PH3_EXT_G5_WS_01_003_01', 'Range: multiples, listed'],
  ['PH3_EXT_G5_WS_B2_025_01', 'Range: multiples, times table'],
  ['EXT_G5_WS_B4_003', 'Range: between'],
  ['PH3_EXT_G5_WS_01_016_03', 'Slots: 4-digit odd'],
  ['EXT_G5_WS_01_014', 'Slots: a rule per place'],
  ['EXT_G5_WS_01_015', 'Slots: given digits'],
  ['EXT_G5_WS_01_016', 'Slots: below 5000'],
  ['PH3_EXT_G5_WS_01_012_02', 'Pages: 150'],
  ['PH3_EXT_G5_WS_B2_025_02', 'Pages: 75'],
  ['EXT_G5_WS_B4_018', 'Digit hunt'],
  ['EXT_G5_WS_01_012', 'Greatest odd number'],
];

function findRow(id: string): { row: BankRow; node: string } | null {
  const root = path.join(process.cwd(), 'data', 'bank');
  for (const dir of readdirSync(root)) {
    if (!/^grade\d+$/.test(dir)) continue;
    for (const file of readdirSync(path.join(root, dir))) {
      if (!file.endsWith('.json')) continue;
      const rows = JSON.parse(readFileSync(path.join(root, dir, file), 'utf8')) as BankRow[];
      const row = Array.isArray(rows) ? rows.find((r) => r.id === id) : undefined;
      if (row) return { row, node: row.node ?? file.replace(/\.json$/, '') };
    }
  }
  return null;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function CountingStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; miss?: string } }) {
  const q = searchParams.q?.trim() || SHAPES[0][0];
  const found = findRow(q);
  const script = teachFor(q);
  const lesson = found && script ? countingLogic.fromLesson(q, script.beats, keyedText(found.row), found.node) : null;
  const scene: CountScene | undefined = lesson && countingLogic.problems(lesson.scene).length === 0 ? lesson.scene : undefined;
  const nav = (
    <nav className="flex flex-wrap gap-2">
      {SHAPES.map(([id, name]) => (
        <Link key={id} href={`/dev/living/counting-stage?q=${id}&at=0`} className={`rounded-lg border-2 px-2 py-1 text-caption font-bold ${id === q ? 'border-action text-action' : 'border-line text-ink'}`}>
          {name}
        </Link>
      ))}
    </nav>
  );
  if (!scene) {
    return (
      <main className="space-y-4 p-6 text-body text-ink">
        {nav}
        <p>No counting scene for {q}.</p>
      </main>
    );
  }
  const cursors = cursorsOf(scene);
  const at = Math.max(0, Math.min(cursors.length - 1, searchParams.at ? Number(searchParams.at) : cursors.length - 1));
  const boxParam = searchParams.box || '340x300,600x400,830x530';
  const boxes = boxParam
    .split(',')
    .map((b) => b.split('x').map(Number))
    .filter(([w, h]) => w > 0 && h > 0);
  const next = cursors[at + 1];
  const nextAsk = next ? (scene.lines[next.line].frames[next.frame].ask as CountAsk | undefined) : undefined;
  const missChoice = nextAsk?.lopsided ? Number(Object.keys(nextAsk.lopsided)[0]) : undefined;
  const miss = searchParams.miss === '1' && nextAsk && next && missChoice !== undefined ? { ask: nextAsk, choice: missChoice, next, key: 1 } : null;
  const href = (n: number) => `/dev/living/counting-stage?q=${q}&at=${n}&box=${boxParam}${searchParams.miss === '1' ? '&miss=1' : ''}`;

  return (
    <main data-wide="" className="space-y-4 p-4 text-ink">
      {nav}
      <p className="text-body font-bold">
        {q}: {scene.title}, move {at} of {cursors.length - 1}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {cursors.map((_, i) => (
          <Link key={i} href={href(i)} className={`rounded-md px-2 py-1 text-caption font-bold ${i === at ? 'bg-action text-card' : 'bg-soft text-ink'}`}>{i}</Link>
        ))}
      </div>
      {nextAsk && <p className="max-w-3xl text-body text-ink-muted">Next asks: {nextAsk.prompt} ({nextAsk.choices.join(' / ')})</p>}
      <Player key={`${q}-${at}-${boxParam}-${searchParams.miss ?? ''}`} scene={scene} start={at} boxes={boxes} miss={miss} />
    </main>
  );
}
