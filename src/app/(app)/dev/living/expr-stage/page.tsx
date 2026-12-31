import { readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { EXPR_NODES, exprFromLesson } from '@/lib/living/expr/fromLesson';
import { exprProblems } from '@/lib/living/expr/checks';
import ExprStory from '@/components/living/expr/ExprStory';

/**
 * Developer story page for the expressions board, with no database and no player: a lesson's
 * scene drawn at the three stage sizes, stepped with Back and Next.
 *
 *   /dev/living/expr-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530
 *
 * `at` counts the scene's moves from 0; `every=1` draws every move at once, still. The links
 * are one question of each shape added in Dec 2026 (claims, runs, later lines, squares).
 * Closed in production unless unlocked (the /dev layout).
 */

const SAMPLES = [
  'EXT_G5_FP_2017_010', // signs
  'EXT_G5_FP_2018_037', // brackets
  'EXT_G5_WS_B4_027', // statement
  'EXT_G5_FP_2019_005', // option, letters worked out from others
  'VAR2_EXT_G5_WS_01_003_03', // run
  'IPMTB_grade5_ch09_q036', // later line
  'AIGEN_grade5_c1429cf6-78e1-40bb-9fa8-b77c5ca16e08', // squares
];

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

let BANK: Array<{ node: string; row: BankRow }> | null = null;
function bankRow(id: string): { node: string; row: BankRow } | undefined {
  if (!BANK) {
    BANK = Array.from(EXPR_NODES).flatMap((node) =>
      (JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[]).map((row) => ({ node, row })),
    );
  }
  return BANK.find((r) => r.row.id === id);
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function ExprStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; every?: string } }) {
  const q = searchParams.q?.trim() || SAMPLES[0];
  const found = bankRow(q);
  const script = teachFor(q);
  const living = found && script ? exprFromLesson(q, script.beats, keyedText(found.row), found.node) : null;
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-5 p-4 text-ink">
      <nav className="flex flex-wrap gap-2 text-caption font-bold">
        {SAMPLES.map((id) => (
          <Link key={id} href={`/dev/living/expr-stage?q=${encodeURIComponent(id)}`} className={`rounded-lg border-2 px-2 py-1 ${id === q ? 'border-action' : 'border-line'}`}>
            {id.replace(/^AIGEN_grade5_(.{8}).*$/, 'AIGEN $1')}
          </Link>
        ))}
      </nav>
      {living && exprProblems(living.scene).length === 0 ? (
        <>
          <p className="text-body font-bold" data-lines={living.scene.lines.length}>
            {q}: {living.scene.title}
          </p>
          <ExprStory key={q} scene={living.scene} start={searchParams.at ? Number(searchParams.at) : 0} boxes={boxes} every={searchParams.every === '1'} />
        </>
      ) : (
        <p className="text-body">No expressions scene for {q}.</p>
      )}
    </main>
  );
}
