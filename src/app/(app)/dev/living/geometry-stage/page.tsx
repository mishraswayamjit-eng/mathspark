import { readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import { teachFor } from '@/lib/teach/lookup';
import { GEOMETRY_NODES, geometryFromLesson } from '@/lib/living/geometry/fromLesson';
import { geometryProblems } from '@/lib/living/geometry/checks';
import GeometryStory from '@/components/living/geometry/GeometryStory';

/**
 * Developer story page for the geometry board, with no database and no player: a lesson's
 * scene drawn at the three stage sizes, stepped with Back and Next.
 *
 *   /dev/living/geometry-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530
 *
 * `at` counts the scene's moves from 0; `every=1` draws every move at once, still. The links
 * are one question of each newer kind added in Dec 2026, then one of each first kind.
 * Closed in production unless unlocked (the /dev layout).
 */

const SAMPLES = [
  'AIGEN_grade5_a41aeda1-2994-45eb-bd4f-e1569ca5e01d', // isosceles: the two equal angles
  'AIGEN_grade5_2def0f90-4ce7-434e-aab2-37232943d8ba', // 1 part and 3 parts of a straight line
  'IPMTB_grade5_ch18_q004', // two equal parts of a right angle
  'PH3_EXT_G5_WS_B6_022_04', // two lines crossing
  'IPMTB_grade5_ch19_q024', // perimeter of a triangle
  'IPMTB_grade5_ch19_q011', // the third side from the perimeter
  'IPMTB_grade5_ch19_q025', // a rectangle 3 breadths long
  'IPMTB_grade5_ch19_q003', // a breadth from the perimeter
  'VAR_G5_vary_perimeter_area_V317', // first kinds
  'VAR_G5_vary_angles_V03',
  // Round 2: figures built from the numbers a lesson states.
  'AIGEN_grade5_3a216919-51a0-4f8b-a087-88b3a93ee342', // angles of a triangle in equal parts and an extra
  'AIGEN_grade5_6cb0fd51-b9ec-4af4-ae61-e10d51f80241', // three sides that cannot close up
  'AIGEN_grade5_8b6664e9-c712-46b8-9b03-162ddfa6dd61', // three sides that close up
  'G5A_TRIANGLES_009', // an exterior angle
  'AIGEN_grade5_87ad8698-a1e0-45de-a77f-0ba953734090', // isosceles, a third side so much longer
  'AIGEN_grade5_00efe1c8-40bf-4888-99b3-39621734633c', // half of the angle next door
  'AIGEN_grade5_bd76f893-4f5e-4117-8742-9586a3e2c636', // the rest of a full turn
  'G5A_ANGLES_006', // two lines crossing, three angles together
];

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

let BANK: Array<{ node: string; row: BankRow }> | null = null;
function bankRow(id: string): { node: string; row: BankRow } | undefined {
  if (!BANK) {
    BANK = Array.from(GEOMETRY_NODES).flatMap((node) =>
      (JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[]).map((row) => ({ node, row })),
    );
  }
  return BANK.find((r) => r.row.id === id);
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function GeometryStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; every?: string } }) {
  const q = searchParams.q?.trim() || SAMPLES[0];
  const found = bankRow(q);
  const script = teachFor(q);
  const living = found && script ? geometryFromLesson(q, script.beats, keyedText(found.row)) : null;
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-5 p-4 text-ink">
      <nav className="flex flex-wrap gap-2 text-caption font-bold">
        {SAMPLES.map((id) => (
          <Link key={id} href={`/dev/living/geometry-stage?q=${encodeURIComponent(id)}`} className={`rounded-lg border-2 px-2 py-1 ${id === q ? 'border-action' : 'border-line'}`}>
            {id.replace(/^AIGEN_grade5_(.{8}).*$/, 'AIGEN $1')}
          </Link>
        ))}
      </nav>
      {living && geometryProblems(living.scene).length === 0 ? (
        <>
          <p className="text-body font-bold" data-lines={living.scene.lines.length}>
            {q}: {living.scene.title}
          </p>
          <GeometryStory key={q} scene={living.scene} start={searchParams.at ? Number(searchParams.at) : 0} boxes={boxes} every={searchParams.every === '1'} />
        </>
      ) : (
        <p className="text-body">No geometry scene for {q}.</p>
      )}
    </main>
  );
}
