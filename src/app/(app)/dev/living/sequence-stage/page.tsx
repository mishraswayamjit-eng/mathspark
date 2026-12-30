import { readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { sequenceLogic } from '@/lib/living/sequence/logic';
import { sequenceFromLesson } from '@/lib/living/sequence/fromLesson';
import { sequenceProblems } from '@/lib/living/sequence/checks';
import SequenceStory from '@/components/living/sequence/SequenceStory';

/**
 * Developer story page for the sequence strip, with no database and no player: each shape's
 * gallery question drawn at the three stage sizes, stepped with Back and Next.
 *
 *   /dev/living/sequence-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530
 *
 * `at` counts the scene's moves from 0; `every=1` draws every move at once, still. Closed in production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

/** gr5_mixed questions the narrow mixed readers serve (design/living-maths/boards/mixed-round3.md). */
const MIXED_SAMPLES = ['EXT_G5_WS_01_018', 'EXT_G5_WS_B2_014', 'EXT_G5_WS_B2_028'];

let BANK: Array<BankRow & { node: string }> | null = null;
function bankRow(id: string): (BankRow & { node: string }) | undefined {
  if (!BANK) {
    // gr5_placevalue: the steps-from-a-start reader (number round three).
    BANK = ['gr5_sequences', 'gr5_mixed', 'gr5_placevalue'].flatMap((node) =>
      (JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as BankRow[]).map((r) => ({ ...r, node })),
    );
  }
  return BANK.find((r) => r.id === id);
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function SequenceStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; every?: string } }) {
  const q = searchParams.q?.trim() || sequenceLogic.samples[0];
  const row = bankRow(q);
  const script = teachFor(q);
  const living = row && script ? sequenceFromLesson(q, script.beats, keyedText(row), row.node) : null;
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-5 p-4 text-ink">
      <nav className="flex flex-wrap gap-2 text-caption font-bold">
        {[...sequenceLogic.samples, ...MIXED_SAMPLES].map((id) => (
          <Link key={id} href={`/dev/living/sequence-stage?q=${encodeURIComponent(id)}`} className={`rounded-lg border-2 px-2 py-1 ${id === q ? 'border-action' : 'border-line'}`}>
            {id.replace(/^AIGEN_grade5_(.{8}).*$/, 'AIGEN $1')}
          </Link>
        ))}
      </nav>
      {living && sequenceProblems(living.scene).length === 0 ? (
        <>
          <p className="text-body font-bold">
            {q}: {living.scene.title} ({living.scene.mode})
          </p>
          <SequenceStory key={q} scene={living.scene} start={searchParams.at ? Number(searchParams.at) : 0} boxes={boxes} every={searchParams.every === '1'} />
        </>
      ) : (
        <p className="text-body">No sequence scene for {q}.</p>
      )}
    </main>
  );
}
