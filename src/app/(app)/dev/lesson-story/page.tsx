import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import { teachFor } from '@/lib/teach/lookup';
import { BOARDS } from '@/lib/living/registry';
import type { LivingLessonData } from '@/lib/living/beats';
import { LIVING_GROUPS, findLivingLesson, type LivingLessonCard } from '@/lib/living/showcase';
import LivingLesson from '../../learn/living/[questionId]/LivingLesson';

/**
 * Developer story page for the Living Maths lesson player: the real lesson page's
 * chrome (header, stage, board, narration, controls, what comes after), with the
 * lesson built here on the server by the existing deterministic builders, so it
 * runs with no database and no sign-in. Nothing is saved except the device-only
 * "watched" tick the real page keeps too.
 *
 *   /dev/lesson-story                 the first Living Maths lesson
 *   /dev/lesson-story?q=<question id> any question with a lesson (a Living board if one serves it)
 *
 * The lesson is also printed as JSON in #lesson-json (the shape /api/teach returns),
 * so a browser test can play the real /learn/living/<id> page with it.
 * Closed in production unless unlocked (the /dev layout).
 */

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

let BANK: Map<string, { row: BankRow; node: string }> | null = null;

/** Every question in data/bank/gradeN/*.json, by id. The chapter is the row's node, else the file name. */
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

/** The Living lesson the first board serving the chapter makes without problems, as the lesson route does. */
function livingFor(id: string, node: string, row: BankRow, beats: Parameters<(typeof BOARDS)[number]['fromLesson']>[1]): LivingLessonData | null {
  for (const b of BOARDS) {
    if (!b.nodes.has(node)) continue;
    const lesson = b.fromLesson(id, beats, keyedText(row), node);
    if (lesson && b.problems(lesson.scene).length === 0) return lesson;
  }
  return null;
}

export default function LessonStoryPage({ searchParams }: { searchParams: { q?: string } }) {
  const first = LIVING_GROUPS[0].lessons[0];
  const q = typeof searchParams.q === 'string' && searchParams.q.trim() ? searchParams.q.trim() : first.questionId;
  const found = bank().get(q);
  const script = teachFor(q);
  const shown = findLivingLesson(q);
  const card: LivingLessonCard = shown
    ? shown.lesson
    : { questionId: q, node: found ? found.node : '', title: 'Lesson story', label: q };

  if (!found || !script) {
    return (
      <div className="px-4 pt-8 space-y-3">
        <PageHeader title="Lesson story" backHref="/dev" backLabel="Back to the developer pages" />
        <p className="text-body text-ink">No lesson for {q}. Try one of the Living Maths lessons:</p>
        <ul className="space-y-1">
          {LIVING_GROUPS.map((g) => (
            <li key={g.board}>
              <Link className="text-label text-action underline" href={'/dev/lesson-story?q=' + encodeURIComponent(g.lessons[0].questionId)}>
                {g.name}: {g.lessons[0].title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const living = livingFor(q, found.node, found.row, script.beats);
  const initial = { beats: script.beats, ...(living ? { living } : {}) };

  return (
    <WidePage className="pb-6 tab:pb-8">
      <PageHeader title={card.title} subtitle={shown ? shown.group.name : 'Developer story'} backHref="/dev" backLabel="Back to the developer pages" />
      <div className="px-3 pt-5 tab:px-0 tab:pt-1">
        <LivingLesson
          key={q}
          lesson={card}
          topicName=""
          practiceHref="/practice"
          next={null}
          initial={initial}
        />
      </div>
      <script id="lesson-json" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(initial).replace(/</g, '\\u003c') }} />
    </WidePage>
  );
}
