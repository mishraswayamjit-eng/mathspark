import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { teachFor } from '@/lib/teach/lookup';
import { journeyFromLesson } from '@/lib/living/journey/fromLesson';
import { journeyProblems } from '@/lib/living/journey/checks';
import type { JourneyScene } from '@/lib/living/journey/types';
import JourneyStage from './JourneyStage';

/**
 * Developer story page for the journey board at stage size, with no database and no player:
 * each scene drawn in boxes of given sizes, each box setting --board-w and --board-h as the
 * lesson player's BoardBox does, stepped through with buttons.
 *
 *   /dev/living/journey-stage?q=<id>,<id>&at=<move>&box=830x530,600x400,340x300
 *
 * `q`: question ids (default: the two second-mover trips of the second speed round). `at`: the
 * move every scene starts on (default: the last). Closed in production unless unlocked (the /dev
 * layout).
 */

const DEFAULT_IDS = [
  'AIGEN_grade5_7c4fc3bc-d48a-4421-952e-19b607aebd1b',
  'AIGEN_grade5_a6765258-aa69-4276-8490-060e8e11c0d8',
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
  scene: JourneyScene | null;
}

export default function JourneyStagePage({ searchParams }: { searchParams: { q?: string; at?: string; box?: string } }) {
  const ids = (searchParams.q?.trim() ? searchParams.q.split(',') : DEFAULT_IDS).map((s) => s.trim()).filter(Boolean);
  const items: StoryItem[] = ids.map((id) => {
    const row = bank().get(id);
    const script = teachFor(id);
    const keyed = row ? keyedText(row) : '';
    const lesson = row && script ? journeyFromLesson(id, script.beats, keyed) : null;
    const scene = lesson && journeyProblems(lesson.scene).length === 0 ? lesson.scene : null;
    return { id, question: row?.questionText ?? '(not in the Grade 5 bank)', keyed, scene };
  });
  const boxes = (searchParams.box || '830x530,600x400,340x300')
    .split(',')
    .map((b) => b.split('x').map(Number))
    .filter(([w, h]) => w > 0 && h > 0) as Array<[number, number]>;
  const at = searchParams.at !== undefined && searchParams.at !== '' ? Number(searchParams.at) : null;

  return (
    <main className="space-y-8 p-4 text-ink">
      <h1 className="text-heading font-extrabold">Journey board at stage size</h1>
      <JourneyStage items={items} boxes={boxes} at={at} />
    </main>
  );
}
