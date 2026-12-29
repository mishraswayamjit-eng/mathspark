import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import type { CSSProperties } from 'react';
import { teachFor } from '@/lib/teach/lookup';
import { BOARDS } from '@/lib/living/registry';
import { cursorsOf } from '@/lib/living/scene';
import type { LivingLessonData } from '@/lib/living/beats';
import type { PlaceScene } from '@/lib/living/place/types';
import type { GeoScene } from '@/lib/living/geometry/types';
import PlaceBoard from '@/components/living/place/PlaceBoard';
import GeometryBoard from '@/components/living/geometry/GeometryBoard';

/**
 * Developer story page for the place-value and geometry boards at stage size, with no
 * database and no player: one move of a lesson's scene drawn in boxes of given sizes,
 * each box setting --board-w and --board-h as the lesson player's BoardBox does.
 *
 *   /dev/living/place-stage?q=<question id>&at=<move>&box=1100x600,640x380,560x384
 *
 * `at` counts the scene's moves from 0 (default: the last move). A box narrower than
 * 560 px shows the phone board. Closed in production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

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

export default function PlaceStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string } }) {
  const q = searchParams.q?.trim() || 'EXT_G5_FP_2023_001';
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
  if (!scene || (scene.board !== 'place' && scene.board !== 'geometry')) {
    return <main className="p-6 text-body text-ink">No place-value or geometry scene for {q}.</main>;
  }
  const cursors = cursorsOf(scene);
  const at = Math.max(0, Math.min(cursors.length - 1, searchParams.at ? Number(searchParams.at) : cursors.length - 1));
  const boxes = (searchParams.box || '1100x600,888x654,640x380,560x384,350x288')
    .split(',')
    .map((b) => b.split('x').map(Number))
    .filter(([w, h]) => w > 0 && h > 0);

  return (
    <main className="space-y-6 p-4 text-ink">
      <p className="text-body font-bold">
        {q}: {scene.title}, move {at} of {cursors.length - 1}
      </p>
      {boxes.map(([w, h]) => (
        <section key={w + 'x' + h} className="max-w-full space-y-1 overflow-x-auto">
          <p className="text-caption font-bold text-ink-muted">Box {w} × {h}</p>
          <div
            data-board-box=""
            className="rounded-card border-2 border-line bg-canvas"
            style={{ width: w, '--board-w': w + 'px', '--board-h': h + 'px' } as CSSProperties}
          >
            {scene.board === 'place' ? (
              <PlaceBoard scene={scene as PlaceScene} cursor={cursors[at]} cursorKey={at} animate={false} reducedMotion miss={null} size={w >= 560 ? 'tall' : 'compact'} />
            ) : (
              <GeometryBoard scene={scene as GeoScene} cursor={cursors[at]} cursorKey={at} animate={false} reducedMotion miss={null} size={w >= 560 ? 'tall' : 'compact'} />
            )}
          </div>
        </section>
      ))}
    </main>
  );
}
