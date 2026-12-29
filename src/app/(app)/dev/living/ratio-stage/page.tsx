import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { teachFor } from '@/lib/teach/lookup';
import { BOARDS } from '@/lib/living/registry';
import { cursorsOf, frameAt } from '@/lib/living/scene';
import type { LivingLessonData } from '@/lib/living/beats';
import type { RatioScene } from '@/lib/living/ratio/types';
import type { LadderScene } from '@/lib/living/ladder/types';
import RatioBoard from '@/components/living/ratio/RatioBoard';
import LadderBoard from '@/components/living/ladder/LadderBoard';

/**
 * Developer story page for the ratio table and the unit ladder, with no database and no
 * player: one move of a lesson's scene drawn in boxes of given sizes, each box setting
 * --board-w and --board-h as the lesson player's BoardBox does. Step with the buttons.
 *
 *   /dev/living/ratio-stage?q=<question id>&at=<move>&box=340x300,600x400,830x530&miss=1
 *
 * `at` counts the scene's moves from 0. `miss=1` draws what the first choice that misses
 * would show at the next turn. Closed in production unless unlocked (the /dev layout).
 */

const SHAPES: Array<{ id: string; name: string }> = [
  { id: 'EXT_G5_FP_2017_031', name: 'Ratio: price of one, with a dozen' },
  { id: 'EXT_G5_FP_2016_034', name: 'Ratio: price of many' },
  { id: 'EXT_G5_WS_B3_021', name: 'Ratio: a rate' },
  { id: 'AIGEN_grade5_c8f3a7cb-530e-4e77-9630-f3e546143d59', name: 'Ratio: a known share' },
  { id: 'AIGEN_grade5_654c93ce-cbc1-4228-831b-caa6ecc410d0', name: 'Ratio: shared three ways' },
  { id: 'AIGEN_grade5_29c81b6d-a4f6-47b3-930f-76d2073ba15e', name: 'Ratio: two ratios, one bridge' },
  { id: 'EXT_G5_FP_2017_008', name: 'Ratio: more men, fewer hours' },
  { id: 'EXT_G5_FP_2019_009', name: 'Ratio: two things change' },
  { id: 'BOOST_EXT_G5_WS_B2_006_05', name: 'Ratio: total cost' },
  { id: 'BOOST_EXT_G5_WS_B2_006_06', name: 'Ratio: total cost, then change' },
  { id: 'VAR2_EXT_G5_WS_B3_006_04', name: 'Ladder: convert up a step' },
  { id: 'VAR2_EXT_G5_WS_B2_026_04', name: 'Ladder: convert, short run' },
  { id: 'VAR2_EXT_G5_WS_B6_006_04_p2b', name: 'Ladder: glasses per litre' },
  { id: 'VAR2_EXT_G5_WS_B6_005_02', name: 'Ladder: sharing the millilitres' },
  { id: 'VAR2_EXT_G5_WS_B2_026_02', name: 'Ladder: glasses, some left over' },
  { id: 'G5A_MEASUREMENT_010', name: 'Ladder: one change, then the lesson' },
  { id: 'G5A_MEASUREMENT_011', name: 'Ladder: two tokens' },
  { id: 'G5A_MEASUREMENT_005', name: 'Ladder: a mixed amount joined' },
];

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function findRow(id: string): { row: BankRow; node: string } | null {
  const dir = path.join(process.cwd(), 'data', 'bank', 'grade5');
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const rows = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as BankRow[];
    const row = Array.isArray(rows) ? rows.find((r) => r.id === id) : undefined;
    if (row) return { row, node: row.node ?? file.replace(/\.json$/, '') };
  }
  return null;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

const BUTTON = 'inline-flex min-h-[48px] items-center rounded-control border-2 border-line bg-card px-4 font-bold';

export default function RatioStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string; miss?: string } }) {
  const q = searchParams.q?.trim() || SHAPES[0].id;
  const found = findRow(q);
  const script = teachFor(q);
  let living: LivingLessonData | null = null;
  if (found && script) {
    for (const b of BOARDS) {
      if (!b.nodes.has(found.node)) continue;
      const lesson = b.fromLesson(q, script.beats, keyedText(found.row), found.node);
      if (lesson && b.problems(lesson.scene).length === 0) { living = lesson; break; }
    }
  }
  const scene = living?.scene;
  const list = (
    <nav className="flex flex-wrap gap-2">
      {SHAPES.map((s) => (
        <Link key={s.id} href={`?q=${encodeURIComponent(s.id)}&at=0`} className={BUTTON} style={s.id === q ? { borderColor: 'var(--color-action)' } : undefined}>
          {s.name}
        </Link>
      ))}
    </nav>
  );
  if (!scene || (scene.board !== 'ratio' && scene.board !== 'ladder')) {
    return <main className="space-y-4 p-6 text-body text-ink">{list}<p>No ratio-table or unit-ladder scene for {q}.</p></main>;
  }
  const cursors = cursorsOf(scene);
  const at = Math.max(0, Math.min(cursors.length - 1, searchParams.at ? Number(searchParams.at) : 0));
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number))
    .filter(([w, h]) => w > 0 && h > 0);
  const next = cursors[at + 1];
  const ask = next ? frameAt(scene, next)?.ask : undefined;
  const missChoice = ask ? ask.choices.findIndex((_, i) => i !== ask.answer) : -1;
  const miss = searchParams.miss === '1' && ask && next && missChoice >= 0 ? { ask, choice: missChoice, next, key: 1 } : null;
  const frame = frameAt(scene, cursors[at]);
  const link = (n: number, extra = '') => `?q=${encodeURIComponent(q)}&at=${n}${searchParams.box ? `&box=${searchParams.box}` : ''}${extra}`;

  return (
    <main className="space-y-6 p-4 text-ink">
      {list}
      <p className="text-body font-bold">
        {q}: {scene.title}, move {at} of {cursors.length - 1}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={link(Math.max(0, at - 1))} className={BUTTON} data-step-prev="">Back a move</Link>
        <Link href={link(Math.min(cursors.length - 1, at + 1))} className={BUTTON} data-step-next="">Next move</Link>
        {ask ? <Link href={link(at, '&miss=1')} className={BUTTON}>Show a miss at the next turn</Link> : null}
      </div>
      <p className="text-body">{frame?.say}</p>
      {ask ? <p className="text-body text-ink-muted">Next turn: {ask.prompt} ({ask.choices.join(' / ')})</p> : null}
      {boxes.map(([w, h]) => (
        <section key={w + 'x' + h} className="space-y-1">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          <div
            data-board-box=""
            data-box={`${w}x${h}`}
            className="rounded-card border-2 border-line bg-canvas"
            style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}
          >
            {scene.board === 'ratio' ? (
              <RatioBoard scene={scene as RatioScene} cursor={cursors[at]} cursorKey={at} animate={false} reducedMotion miss={miss} size={w >= 560 ? 'tall' : 'compact'} />
            ) : (
              <LadderBoard scene={scene as LadderScene} cursor={cursors[at]} cursorKey={at} animate={false} reducedMotion miss={miss} size={w >= 560 ? 'tall' : 'compact'} />
            )}
          </div>
        </section>
      ))}
    </main>
  );
}
