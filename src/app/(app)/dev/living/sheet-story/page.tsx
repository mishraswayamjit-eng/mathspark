import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { teachFor } from '@/lib/teach/lookup';
import { BOARDS } from '@/lib/living/registry';
import type { LivingLessonData } from '@/lib/living/beats';
import type { AnswerKey, Question, StepItem } from '@/types';
import SheetStory from './SheetStory';

/**
 * Developer story for the lesson's frame on the practice screen, with no database:
 * the real lesson sheet ("See it move", phones), the docked working pane with
 * "Explain it to me" (tablet and laptop) beside Sparky's bubble, and the practice
 * screen's stage around them. The lesson is built here on the server by the
 * deterministic builders, as the gallery does, and handed to the page's lesson
 * requests in the browser, so nothing is fetched from the server and nothing is saved.
 *
 *   /dev/living/sheet-story?q=<question id>
 *   /dev/living/sheet-story?q=<question id>&old=1   the sheet as it was before, to compare
 *
 * Closed in production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  node?: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
  hints?: string[];
  stepByStep?: StepItem[];
}

let BANK: Map<string, { row: BankRow; node: string }> | null = null;

function bank(): Map<string, { row: BankRow; node: string }> {
  if (BANK) return BANK;
  const out = new Map<string, { row: BankRow; node: string }>();
  const root = path.join(process.cwd(), 'data', 'bank');
  for (const dir of readdirSync(root)) {
    if (!/^grade\d+$/.test(dir)) continue;
    for (const file of readdirSync(path.join(root, dir))) {
      if (!file.endsWith('.json')) continue;
      const rows = JSON.parse(readFileSync(path.join(root, dir, file), 'utf8')) as BankRow[];
      if (!Array.isArray(rows)) continue;
      for (const row of rows) out.set(row.id, { row, node: row.node ?? file.replace(/\.json$/, '') });
    }
  }
  BANK = out;
  return out;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

export default function SheetStoryPage({ searchParams }: { searchParams: { q?: string; old?: string } }) {
  const q = typeof searchParams.q === 'string' && searchParams.q.trim() ? searchParams.q.trim() : 'G5A_DIVISIBILITY_008';
  const found = bank().get(q);
  const script = teachFor(q);
  if (!found || !script) {
    return <p className="p-6 text-body text-ink">No lesson for {q}.</p>;
  }
  let living: LivingLessonData | null = null;
  for (const b of BOARDS) {
    if (!b.nodes.has(found.node)) continue;
    const lesson = b.fromLesson(q, script.beats, keyedText(found.row), found.node);
    if (lesson && b.problems(lesson.scene).length === 0) {
      living = lesson;
      break;
    }
  }
  const row = found.row;
  const opt = (i: number) => (row.options[i] ? row.options[i].text : '');
  const hints = row.hints ?? [];
  const question: Question = {
    id: row.id,
    topicId: found.node,
    subTopic: found.node,
    difficulty: 'Medium',
    questionText: row.questionText,
    questionLatex: '',
    option1: opt(0),
    option2: opt(1),
    option3: opt(2),
    option4: opt(3),
    correctAnswer: (['A', 'B', 'C', 'D'].includes(row.correctAnswer) ? row.correctAnswer : 'A') as AnswerKey,
    hint1: hints[0] ?? '',
    hint2: hints[1] ?? '',
    hint3: hints[2] ?? '',
    stepByStep: Array.isArray(row.stepByStep) ? row.stepByStep : [],
    misconceptionA: '',
    misconceptionB: '',
    misconceptionC: '',
    misconceptionD: '',
    source: 'story',
  };
  const lesson = { questionId: q, beats: script.beats, ...(living ? { living } : {}) };
  return <SheetStory key={q} question={question} lesson={lesson} board={living ? living.scene.board ?? 'flow' : null} old={searchParams.old === '1'} />;
}
