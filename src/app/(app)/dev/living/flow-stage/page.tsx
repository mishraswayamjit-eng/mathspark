import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { livingLessonFor } from '@/lib/living/registry';
import { sceneProblems } from '@/lib/living/sceneChecks';
import type { FlowScene } from '@/lib/living/flow';
import FlowStory from '@/components/living/FlowStory';

/**
 * Developer story page for the equations board, with no database and no player: a Grade 5
 * question's flow scene (as livingLessonFor serves it) drawn at the three stage sizes,
 * stepped with Back and Next.
 *
 *   /dev/living/flow-stage?q=<question id>&at=<move>&box=340x288,600x384,830x530
 *
 * `at` counts the scene's moves from 0; `every=1` draws every move at once, still (with
 * reduced motion; for sizes, step with Next: the stage boxes there are what a child sees).
 * Closed in production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

/** A few questions to start from: one of each shape. */
const SAMPLES = [
  'BOOST_EXT_G5_WS_B5_001_05',
  'VAR2_EXT_G5_WS_B5_011_04_p2b',
  'EXT_G5_FP_2019_028',
  'EXT_G5_FP_2023_007',
  'AIGEN_grade5_433beb48-bc06-44eb-b701-2a7f1ca2c03c',
  'EXT_G5_FP_2018_018',
];

let BANK: Map<string, { row: BankRow; node: string }> | null = null;
function bankRow(id: string): { row: BankRow; node: string } | undefined {
  if (!BANK) {
    BANK = new Map();
    const dir = path.join(process.cwd(), 'data', 'bank', 'grade5');
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      for (const row of JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as BankRow[]) {
        BANK.set(row.id, { row, node: row.node ?? file.replace(/\.json$/, '') });
      }
    }
  }
  return BANK.get(id);
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function FlowStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; every?: string } }) {
  const q = searchParams.q?.trim() || SAMPLES[0];
  const found = bankRow(q);
  const script = teachFor(q);
  const living = found && script ? livingLessonFor(found.node, q, script.beats, keyedText(found.row)) : null;
  const scene = living && (living.scene.board ?? 'flow') === 'flow' ? (living.scene as FlowScene) : null;
  const boxes = (searchParams.box || '340x288,600x384,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-5 p-4 text-ink">
      <nav className="flex flex-wrap gap-2 text-caption font-bold">
        {SAMPLES.map((id) => (
          <Link key={id} href={`/dev/living/flow-stage?q=${encodeURIComponent(id)}`} className={`rounded-lg border-2 px-2 py-1 ${id === q ? 'border-action' : 'border-line'}`}>
            {id.replace(/^AIGEN_grade5_(.{8}).*$/, 'AIGEN $1')}
          </Link>
        ))}
      </nav>
      {scene && sceneProblems(scene).length === 0 ? (
        <>
          <p className="text-body font-bold" data-scene={q}>
            {q} ({found?.node}): {scene.title}
          </p>
          <FlowStory key={q} scene={scene} start={searchParams.at ? Number(searchParams.at) : 0} boxes={boxes} every={searchParams.every === '1'} />
        </>
      ) : (
        <p className="text-body">No equations-board scene for {q}.</p>
      )}
    </main>
  );
}
