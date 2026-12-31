import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { teachFor } from '@/lib/teach/lookup';
import { BOARDS } from '@/lib/living/registry';
import type { SquareScene } from '@/lib/living/squares/types';
import SquaresStage, { type StageEntry } from './SquaresStage';

/**
 * Developer story page for the square and root board at stage size, with no database
 * and no player: each lesson's scene in three boxes (a phone, a tablet and a laptop),
 * each box setting --board-w and --board-h as the lesson player's BoardBox does, and
 * buttons to step through the moves (and to see what a missed choice draws).
 *
 *   /dev/living/squares-stage?q=<id>,<id>&i=<lesson>&at=<move>&box=340x300,600x400,830x530
 *
 * With no `q`, one lesson of every shape. `at` counts the scene's moves from 0 (default:
 * the last move). Closed in production unless unlocked (the /dev layout).
 */

const SHAPES: Array<[string, string]> = [
  ['VAR2_EXT_G5_WS_B5_024_04', 'Square: tiles'],
  ['VAR2_EXT_G5_WS_B5_007_04', 'Square: strip square'],
  ['EXT_G5_FP_2018_034', 'Square: strips of 100, 20 and 5'],
  ['EXT_G5_WS_B5_003', 'Square: hands back to the lesson'],
  ['VAR2_EXT_G5_WS_B5_007_01', 'Root: a small one'],
  ['VAR2_EXT_G5_WS_B5_001_01', 'Root: fence and last digit'],
  ['BOOST_EXT_G5_WS_B5_001_05', 'Root equation'],
  ['EXT_G5_WS_B5_014', 'Nearest: take away'],
  ['EXT_G5_FP_2019_034', 'Nearest: add on'],
  ['IPMTB_grade5_ch04_q011', 'Boundary: least of four digits'],
  ['AIGEN_grade5_31ca7208-ca49-4c95-90f3-ca89c7d76a0c', 'Grow: two sides'],
  ['AIGEN_grade5_3a6979fe-4e4c-43ab-9fa8-0c3727ec7112', 'Grow: a row and a column'],
  ['AIGEN_grade5_f1fe077a-4169-4b2d-8add-83014e721e8e', 'Grow: a border'],
  ['AIGEN_grade5_6bbe6abc-c0c0-42b4-926a-2a31c04afbf5', 'Grow: the gap backwards'],
  ['IPMTB_grade5_ch04_q002', 'Which is a square'],
  ['VAR2_EXT_G5_WS_B5_001_02', 'Which is a square: gaps'],
  ['EXT_G5_FP_2017_016', 'Which is a square: last digits'],
];

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

let BANK: Map<string, { row: BankRow; node: string }> | null = null;
function findRow(id: string): { row: BankRow; node: string } | null {
  if (!BANK) {
    BANK = new Map();
    const root = path.join(process.cwd(), 'data', 'bank', 'grade5');
    for (const file of readdirSync(root)) {
      if (!file.endsWith('.json')) continue;
      const rows = JSON.parse(readFileSync(path.join(root, file), 'utf8')) as BankRow[];
      if (Array.isArray(rows)) for (const r of rows) BANK.set(r.id, { row: r, node: r.node ?? file.replace(/\.json$/, '') });
    }
  }
  return BANK.get(id) ?? null;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function sceneFor(id: string): SquareScene | null {
  const found = findRow(id);
  const script = teachFor(id);
  if (!found || !script) return null;
  for (const b of BOARDS) {
    if (!b.nodes.has(found.node)) continue;
    const lesson = b.fromLesson(id, script.beats, keyedText(found.row), found.node);
    if (lesson && b.problems(lesson.scene).length === 0) return lesson.scene.board === 'squares' ? (lesson.scene as SquareScene) : null;
  }
  return null;
}

export default function SquaresStagePage({ searchParams }: { searchParams: { q?: string; i?: string; at?: string; box?: string } }) {
  const asked = searchParams.q?.split(',').map((s) => s.trim()).filter(Boolean);
  const list: Array<[string, string]> = asked?.length ? asked.map((id) => [id, id]) : SHAPES;
  const entries: StageEntry[] = [];
  const missing: string[] = [];
  for (const [id, label] of list) {
    const scene = sceneFor(id);
    if (scene) entries.push({ id, label, scene });
    else missing.push(id);
  }
  const boxes = (searchParams.box || '340x300,600x400,830x530')
    .split(',')
    .map((b) => b.split('x').map(Number) as [number, number])
    .filter(([w, h]) => w > 0 && h > 0);
  return (
    <main className="space-y-4 p-4 text-ink">
      {missing.length > 0 && <p className="text-body text-ink-muted">No square and root scene for {missing.join(', ')}.</p>}
      {entries.length > 0 ? (
        <SquaresStage entries={entries} boxes={boxes} startAt={Number(searchParams.i) || 0} startMove={searchParams.at === undefined ? -1 : Number(searchParams.at)} />
      ) : (
        <p className="text-body">Nothing to show.</p>
      )}
    </main>
  );
}
