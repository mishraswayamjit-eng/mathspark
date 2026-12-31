import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { teachFor } from '@/lib/teach/lookup';
import { barFromLesson } from '@/lib/living/bar/fromLesson';
import { barProblems } from '@/lib/living/bar/checks';
import type { BarScene } from '@/lib/living/bar/types';
import BarMoneyStage from './BarMoneyStage';

/**
 * Developer story page for the bar board's money and mixed recipes (simple interest year
 * strip, per-cent bars, ages, averages, sum and gap) at stage size, with no database and no
 * player: each scene drawn in boxes of given sizes, each box setting --board-w and --board-h
 * as the lesson player's BoardBox does, stepped through with buttons.
 *
 *   /dev/living/bar-money-stage?q=<id>,<id>&at=<move>&box=830x530,600x400,340x300
 *
 * `q`: question ids (default: one of each new recipe). `at`: the move every scene starts on
 * (default: the last). A box narrower than 560 px shows the phone board. Closed in production
 * unless unlocked (the /dev layout).
 */

/** One question for each new recipe. */
const DEFAULT_IDS = [
  'AIGEN_grade5_54d4577b-f74a-4fe4-a21b-2102d004b5ea',
  'EXT_G5_FP_2019_031',
  'AIGEN_grade5_ad2aecc1-d666-4f4a-adb1-77982b0b09e4',
  'AIGEN_grade5_1ffea6d1-eb13-49bd-ab99-25ec5bedcaf1',
  'EXT_G5_FP_2019_016',
  'EXT_G5_FP_2019_002',
  'EXT_G5_FP_2016_005',
  'EXT_G5_FP_2024_015',
  'EXT_G5_FP_2022_005',
  'BOOST_EXT_G5_WS_B2_015_06',
  'VAR2_EXT_G5_WS_B2_012_01',
  'VAR2_EXT_G5_WS_B2_012_02',
  'VAR_EXT_G5_WS_B2_012_01',
  'VAR_EXT_G5_WS_B2_012_05',
  'EXT_G5_WS_B3_030',
];

interface BankRow {
  id: string;
  /** The chapter: the bank file the row is in. */
  node?: string;
  questionText?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

let BANK: Map<string, BankRow> | null = null;

function bank(): Map<string, BankRow> {
  if (BANK) return BANK;
  const out = new Map<string, BankRow>();
  const root = path.join(process.cwd(), 'data', 'bank', 'grade5');
  for (const file of readdirSync(root)) {
    if (!file.endsWith('.json')) continue;
    const rows = JSON.parse(readFileSync(path.join(root, file), 'utf8')) as BankRow[];
    if (Array.isArray(rows)) for (const r of rows) out.set(r.id, { ...r, node: file.replace(/\.json$/, '') });
  }
  BANK = out;
  return out;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export interface StoryItem {
  id: string;
  question: string;
  keyed: string;
  scene: BarScene | null;
}

export default function BarMoneyStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string } }) {
  const ids = (searchParams.q?.trim() ? searchParams.q.split(',') : DEFAULT_IDS).map((s) => s.trim()).filter(Boolean);
  const items: StoryItem[] = ids.map((id) => {
    const row = bank().get(id);
    const script = teachFor(id);
    const keyed = row ? keyedText(row) : '';
    const lesson = row && script ? barFromLesson(id, script.beats, keyed, row.node) : null;
    const scene = lesson && barProblems(lesson.scene).length === 0 ? lesson.scene : null;
    return { id, question: row?.questionText ?? '(not in the Grade 5 bank)', keyed, scene };
  });
  const boxes = (searchParams.box || '830x530,600x400,340x300')
    .split(',')
    .map((b) => b.split('x').map(Number))
    .filter(([w, h]) => w > 0 && h > 0) as Array<[number, number]>;
  const at = searchParams.at !== undefined && searchParams.at !== '' ? Number(searchParams.at) : null;

  return (
    <main className="space-y-8 p-4 text-ink">
      <h1 className="text-heading font-extrabold">Bar board: money and mixed recipes at stage size</h1>
      <BarMoneyStage items={items} boxes={boxes} at={at} />
    </main>
  );
}
