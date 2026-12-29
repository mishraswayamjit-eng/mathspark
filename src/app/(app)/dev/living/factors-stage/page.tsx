import { readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { factorBoardFromLesson, factorBoardProblems } from '@/lib/living/factors/logic';
import FactorStory from '@/components/living/factors/FactorStory';

/**
 * Developer story page for the factor board, with no database and no player: a question's
 * factor scene (trees and Venn, digit tests, prime rows, the multiples strip or the sieve)
 * drawn at the three stage sizes, stepped with Back and Next. The links are the prime-rows,
 * strip and sieve lessons.
 *
 *   /dev/living/factors-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530
 *
 * `at` counts the scene's moves from 0; `every=1` draws every move at once, still. Closed in production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const TOPICS = ['gr5_hcflcm', 'gr5_divisibility'];

let BANK: BankRow[] | null = null;
function bank(): BankRow[] {
  if (!BANK) BANK = TOPICS.flatMap((t) => JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${t}.json`), 'utf8')) as BankRow[]);
  return BANK;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function livingFor(row: BankRow | undefined) {
  const script = row ? teachFor(row.id) : null;
  const living = row && script ? factorBoardFromLesson(row.id, script.beats, keyedText(row)) : null;
  return living && factorBoardProblems(living.scene).length === 0 ? living : null;
}

const LINKED = new Set(['rows', 'strip', 'sieve']);
let ROWS_IDS: string[] | null = null;
function rowsIds(): string[] {
  if (!ROWS_IDS) {
    const order = ['rows', 'strip', 'sieve'];
    const goals = bank().map((r) => ({ id: r.id, goal: livingFor(r)?.scene.goal ?? '' })).filter((g) => LINKED.has(g.goal));
    ROWS_IDS = goals.sort((a, b) => order.indexOf(a.goal) - order.indexOf(b.goal)).map((g) => g.id);
  }
  return ROWS_IDS;
}

export default function FactorsStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; every?: string } }) {
  const ids = rowsIds();
  const q = searchParams.q?.trim() || ids[0];
  const living = livingFor(bank().find((r) => r.id === q));
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-5 p-4 text-ink">
      <nav className="flex flex-wrap gap-2 text-caption font-bold">
        {ids.map((id) => (
          <Link key={id} href={`/dev/living/factors-stage?q=${encodeURIComponent(id)}`} className={`rounded-lg border-2 px-2 py-1 ${id === q ? 'border-action' : 'border-line'}`}>
            {id.replace(/^AIGEN_grade5_(.{8}).*$/, 'AIGEN $1')}
          </Link>
        ))}
      </nav>
      {living ? (
        <>
          <p className="text-body font-bold">
            {q}: {living.scene.title} ({living.scene.goal})
          </p>
          <FactorStory key={q} scene={living.scene} start={searchParams.at ? Number(searchParams.at) : 0} boxes={boxes} every={searchParams.every === '1'} />
        </>
      ) : (
        <p className="text-body">No factor scene for {q}.</p>
      )}
    </main>
  );
}
