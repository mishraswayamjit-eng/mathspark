import { readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { fractionsFromLesson } from '@/lib/living/fractions/fromLesson';
import { fractionsProblems } from '@/lib/living/fractions/checks';
import FractionsStory from '@/components/living/fractions/FractionsStory';

/**
 * Developer story page for the fraction wall, with no database and no player: the questions
 * the wall's further shapes serve (more.ts), drawn at the three stage sizes, stepped with
 * Back and Next.
 *
 *   /dev/living/fractions-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530
 *
 * `at` counts the scene's moves from 0; `every=1` draws every move at once, still. Closed in production unless unlocked (the /dev layout).
 */

/** The Grade 5 questions the further shapes serve (the 40 in livingFractionsMore.test.ts). */
const SAMPLES = [
  'BOOST_EXT_G5_WS_B7_004_06',
  'BOOST_EXT_G5_WS_B7_016_05',
  'BOOST_EXT_G5_WS_B7_017_05',
  'BOOST_EXT_G5_WS_B7_029_05',
  'VAR2_EXT_G5_WS_B7_028_01',
  'VAR2_EXT_G5_WS_B7_030_01',
  'VAR2_EXT_G5_WS_B7_036_01',
  'BOOST_EXT_G5_WS_B7_030_07',
  'BOOST_EXT_G5_WS_B7_032_07',
  'VAR2_EXT_G5_WS_B7_025_04',
  'EXT_G5_FP_2024_031',
  'EXT_G5_WS_B7_006',
  'EXT_G5_FP_2019_011',
  'EXT_G5_FP_2023_031',
  'EXT_G5_WS_B7_003',
  'VAR_G5_vary_fraction_arithmetic_V400',
  'EXT_G5_WS_B7_028',
  'EXT_G5_WS_B7_030',
  'EXT_G5_WS_B7_034',
  'EXT_G5_WS_B7_032',
  'EXT_G5_WS_B7_033',
  'EXT_G5_FP_2018_013',
  'EXT_G5_WS_B7_035',
  'EXT_G5_WS_B7_018',
  'EXT_G5_WS_B7_022',
  'EXT_G5_WS_B7_016',
  'EXT_G5_WS_B7_019',
  'EXT_G5_WS_B7_020',
  'EXT_G5_FP_2016_012',
  'EXT_G5_WS_B7_014',
  'EXT_G5_FP_2018_008',
  'EXT_G5_WS_B7_017',
  'G5A_FRACTIONS_009',
  'EXT_G5_FP_2019_019',
  'EXT_G5_FP_2024_021',
  'EXT_G5_WS_B7_009',
  'EXT_G5_WS_B7_010',
  'EXT_G5_FP_2025_014',
  'EXT_G5_FP_2025_018',
  'EXT_G5_FP_2022_013',
];

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

let BANK: BankRow[] | null = null;
function bankRow(id: string): BankRow | undefined {
  if (!BANK) BANK = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', 'gr5_fractions.json'), 'utf8')) as BankRow[];
  return BANK.find((r) => r.id === id);
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function FractionsStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; every?: string; compact?: string } }) {
  const q = searchParams.q?.trim() || SAMPLES[0];
  const row = bankRow(q);
  const script = teachFor(q);
  const living = row && script ? fractionsFromLesson(q, script.beats, keyedText(row)) : null;
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-5 p-4 text-ink">
      <nav className="flex flex-wrap gap-2 text-caption font-bold">
        {SAMPLES.map((id) => (
          <Link key={id} href={`/dev/living/fractions-stage?q=${encodeURIComponent(id)}`} className={`rounded-lg border-2 px-2 py-1 ${id === q ? 'border-action' : 'border-line'}`}>
            {id}
          </Link>
        ))}
      </nav>
      {living && fractionsProblems(living.scene).length === 0 ? (
        <>
          <p className="text-body font-bold">
            {q}: {living.scene.title} ({living.scene.question.shape})
          </p>
          <FractionsStory key={q} scene={living.scene} start={searchParams.at ? Number(searchParams.at) : 0} boxes={boxes} every={searchParams.every === '1'} compact={searchParams.compact === '1'} />
        </>
      ) : (
        <p className="text-body">No fraction wall scene for {q}.</p>
      )}
    </main>
  );
}
