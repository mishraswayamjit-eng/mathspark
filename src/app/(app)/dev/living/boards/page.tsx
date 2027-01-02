import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import Link from 'next/link';
import TeachPlayer from '@/components/teach/TeachPlayer';
import { teachFor } from '@/lib/teach/lookup';
import { BOARDS, boardChaptersFor, livingLessonWithChapter } from '@/lib/living/registry';
import { KNOWN_LIVING_GRADES, gradeOfNode } from '@/lib/living/grades';
import { livingGradeOn, livingGrades } from '@/lib/living/fromLesson';
import type { LivingLessonData } from '@/lib/living/beats';
import Tape, { TapeBrace } from '@/components/living/tape/Tape';
import { partBoxes, scaleFor, type TapeBar } from '@/lib/living/tape/layout';
import { q as rq } from '@/lib/living/build/rational';
import { getTopicsForGrade } from '@/data/topicTree';
import { livingAvailability, livingAvailabilityFile, livingMapGrades, type SourceCounts } from '@/lib/livingAvailability';

/**
 * Developer gallery for the Living Maths boards: every board's sample questions, and
 * any question by id (?q=<question id>), played through the real lesson player with
 * the lesson built here on the server. No database, no sign-in, nothing saved.
 * ?count=1 also counts how many questions with a lesson each board covers in its
 * chapters. Closed in production unless unlocked (the /dev layout).
 *
 * "Coverage, Grade N" is the availability map the children's screens read
 * (src/lib/livingAvailability.ts): per topic, questions with a scene (every source, and
 * what is shown now with today's switches) and per board. Counted ahead by the census.
 * ?grade=4 shows Grade 4's map (counted as if LIVING_GRADES included 4; children see it
 * only when it does). ?q= plays any question: a Grade 4 question is tried on the boards of
 * the Grade 5 chapters its topic borrows (src/lib/living/borrowed.ts), even while Grade 4
 * is switched off, and the page says whether children would see it.
 */

interface BankRow {
  id: string;
  node?: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

interface Found {
  row: BankRow;
  node: string;
  file: string;
}

let BANK: Map<string, Found> | null = null;

/** Every question in data/bank/gradeN/*.json, by id. The chapter is the row's node, else the file name. */
function bank(): Map<string, Found> {
  if (BANK) return BANK;
  const out = new Map<string, Found>();
  const root = path.join(process.cwd(), 'data', 'bank');
  for (const dir of readdirSync(root)) {
    if (!/^grade\d+$/.test(dir)) continue;
    for (const file of readdirSync(path.join(root, dir))) {
      if (!file.endsWith('.json')) continue;
      const rows = JSON.parse(readFileSync(path.join(root, dir, file), 'utf8')) as BankRow[];
      if (!Array.isArray(rows)) continue;
      for (const row of rows) out.set(row.id, { row, node: row.node ?? file.replace(/\.json$/, ''), file: dir + '/' + file });
    }
  }
  BANK = out;
  return out;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

interface Attempt {
  board: string;
  /** The chapter whose boards were tried (the question's own, or one its topic borrows). */
  chapter: string;
  made: boolean;
  problems: string[];
}

/**
 * Each board serving the chapter (or, for a Grade 4 topic, each borrowed chapter in turn, as
 * if its grade were open): did it make a lesson, and what is wrong with its scene.
 */
function attempts(found: Found, beats: Parameters<(typeof BOARDS)[number]['fromLesson']>[1]): { tries: Attempt[]; living: LivingLessonData | null } {
  const tries: Attempt[] = [];
  let living: LivingLessonData | null = null;
  for (const chapter of boardChaptersFor(found.node, KNOWN_LIVING_GRADES)) {
    for (const b of BOARDS) {
      if (!b.nodes.has(chapter)) continue;
      const lesson = b.fromLesson(found.row.id, beats, keyedText(found.row), chapter);
      const problems = lesson ? b.problems(lesson.scene) : [];
      tries.push({ board: b.board, chapter, made: !!lesson, problems });
      if (lesson && problems.length === 0 && !living) living = lesson;
    }
  }
  // What a child would be shown: for a Grade 4 question that includes the Grade 4 gate (and a
  // board's next way of teaching when its first is refused there), exactly as the lesson route.
  if (gradeOfNode(found.node) === 4) {
    const served = livingLessonWithChapter(found.node, found.row.id, beats, keyedText(found.row), KNOWN_LIVING_GRADES);
    living = served ? served.lesson : null;
  }
  return { tries, living };
}

/** The shared tape with every tone, so a change to it can be seen at a glance. */
const TAPE_SAMPLES: TapeBar[] = [
  { id: 'arjun', name: 'Arjun', parts: [
    { id: 'a1', units: rq(1), tone: 'a', label: '13' },
    { id: 'a2', units: rq(1), tone: 'a', label: '13' },
    { id: 'a3', units: rq(1), tone: 'a', label: '13' },
  ] },
  { id: 'riya', name: 'Riya', parts: [
    { id: 'r1', units: rq(1), tone: 'b', label: '13' },
    { id: 'r2', units: rq(1), tone: 'unknown', label: '?' },
    { id: 'r3', units: rq(1), tone: 'taken', counters: 6 },
    { id: 'r4', units: rq(1), tone: 'check', label: '✓' },
    { id: 'r5', units: rq(1), tone: 'plain' },
  ] },
  { id: 'eighths', name: '3/8', parts: Array.from({ length: 8 }, (_, i) => ({ id: 'e' + i, units: rq(5, 8), tone: i < 3 ? ('a' as const) : ('plain' as const), label: '1/8' })) },
];

function coverage(): Array<{ board: string; withLesson: number; covered: number }> {
  const all = Array.from(bank().values());
  return BOARDS.map((b) => {
    let withLesson = 0;
    let covered = 0;
    for (const f of all) {
      if (!b.nodes.has(f.node)) continue;
      const lesson = teachFor(f.row.id);
      if (!lesson) continue;
      withLesson++;
      const made = b.fromLesson(f.row.id, lesson.beats, keyedText(f.row), f.node);
      if (made && b.problems(made.scene).length === 0) covered++;
    }
    return { board: b.board, withLesson, covered };
  });
}

const sum = (c: SourceCounts) => c.real + c.ai + c.textbook;
const pct = (a: number, b: number) => (b === 0 ? '0%' : `${Math.round((100 * a) / b)}%`);

/** The availability map as a developer reads it: per topic and per board. */
function CoverageTable({ grade }: { grade: number }) {
  const file = livingAvailabilityFile(grade);
  const now = livingAvailability(grade);
  if (!file) return null;
  const nowBy = new Map((now ? now.topics : []).map((t) => [t.nodeId, t]));
  const boardTotals: Record<string, number> = {};
  let served = 0;
  let questions = 0;
  const rows = getTopicsForGrade(file.grade).map((node) => {
    const t = file.topics[node.id];
    const s = t ? sum(t.served) : 0;
    const q = t ? sum(t.questions) : 0;
    served += s;
    questions += q;
    if (t) for (const b of Object.keys(t.boards)) boardTotals[b] = (boardTotals[b] ?? 0) + t.boards[b];
    const shown = nowBy.get(node.id);
    return { node, t, s, q, shown };
  });
  return (
    <section className="rounded-2xl border border-line bg-card p-4 text-label text-ink overflow-x-auto" data-testid="living-coverage">
      <p className="font-extrabold">Coverage, Grade {grade} (availability map)</p>
      <p className="mt-1" data-testid="living-coverage-grades">
        {livingMapGrades().map((g) => (
          <Link key={g} href={`/dev/living/boards?grade=${g}`} className={`mr-2 rounded-lg px-2 py-1 ${g === grade ? 'bg-ink text-card' : 'bg-soft'}`}>
            Grade {g}
          </Link>
        ))}
        <span className="text-ink-muted">Open to children now: {livingGrades().map((g) => `Grade ${g}`).join(', ') || 'none'}</span>
      </p>
      <p className="text-ink-muted mt-1">
        {served} of {questions} questions have a scene ({pct(served, questions)}), every source.
        {now
          ? ` Shown to children now (today's switches): ${now.served} of ${now.questions}.`
          : livingGrades().length === 0
            ? ' Living Maths is switched off: children see none.'
            : ` Grade ${grade} is not in LIVING_GRADES: children see none.`}
      </p>
      <table className="mt-3 w-full text-left text-caption">
        <thead>
          <tr className="border-b border-line">
            <th className="py-1 pr-2">Topic</th>
            <th className="py-1 pr-2">Scenes</th>
            <th className="py-1 pr-2">%</th>
            <th className="py-1 pr-2">Shown now</th>
            <th className="py-1">Boards</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ node, t, s, q, shown }) => (
            <tr key={node.id} className="border-b border-line align-top" data-node={node.id}>
              <td className="py-1 pr-2">{node.name}</td>
              <td className="py-1 pr-2">{s} / {q}</td>
              <td className="py-1 pr-2">{pct(s, q)}</td>
              <td className="py-1 pr-2">{shown ? `${shown.served} / ${shown.questions}` : '0'}</td>
              <td className="py-1">{t ? Object.keys(t.boards).map((b) => `${b} ${t.boards[b]}`).join(', ') : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 font-extrabold">Per board</p>
      <ul className="mt-1" data-testid="living-coverage-boards">
        {BOARDS.map((b) => (
          <li key={b.board}>
            {b.board}: {boardTotals[b.board] ?? 0} questions
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LivingBoardsGallery({ searchParams }: { searchParams: { q?: string; count?: string; grade?: string } }) {
  const q = typeof searchParams.q === 'string' ? searchParams.q.trim() : '';
  const asked = Number(searchParams.grade);
  const grade = livingMapGrades().indexOf(asked) !== -1 ? asked : 5;
  const found = q ? bank().get(q) : undefined;
  const lesson = q ? teachFor(q) : undefined;
  const result = found && lesson ? attempts(found, lesson.beats) : null;
  const counts = searchParams.count === '1' ? coverage() : null;

  return (
    <div className="min-h-screen bg-canvas pb-24 animate-fade-in">
      <header className="sticky top-0 z-10 bg-ink px-4 py-4 text-card">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs uppercase tracking-wide text-card/70">Living Maths · developer gallery</p>
          <h1 className="font-display text-xl">Boards</h1>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-4 space-y-4">
        <form className="flex gap-2" action="/dev/living/boards">
          <input
            name="q"
            defaultValue={q}
            aria-label="Question id"
            placeholder="Question id"
            className="min-h-[48px] flex-1 rounded-xl border border-line bg-card px-3 text-sm text-ink"
          />
          <button type="submit" className="ui-btn min-h-[48px] border-2 border-action bg-card px-4 text-sm text-ink">Play</button>
        </form>

        <CoverageTable grade={grade} />

        <section className="rounded-2xl border border-line bg-card p-4 text-sm text-ink" data-testid="boards">
          {BOARDS.map((b) => (
            <div key={b.board} className="py-1">
              <span className="font-extrabold">{b.board}</span>{' '}
              <span className="text-ink-muted">({Array.from(b.nodes).join(', ')})</span>
              <div className="mt-1 flex flex-wrap gap-2">
                {b.samples.map((id) => (
                  <Link key={id} href={'/dev/living/boards?q=' + encodeURIComponent(id)} className="rounded-lg bg-soft px-2 py-1 text-xs break-all">
                    {id}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {counts && (
            <ul className="mt-3 border-t border-line pt-3" data-testid="coverage">
              {counts.map((c) => (
                <li key={c.board}>
                  {c.board}: {c.covered} of {c.withLesson} questions with a lesson
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-4 space-y-3" data-testid="tape">
          <p className="text-sm font-extrabold text-ink">Shared tape</p>
          {(() => {
            const px = scaleFor(TAPE_SAMPLES, 260);
            const riya = partBoxes(TAPE_SAMPLES[1], px);
            return (
              <>
                {TAPE_SAMPLES.map((bar) => (
                  <Tape key={bar.id} bar={bar} pxPerUnit={px} nameWidth={56} />
                ))}
                <div style={{ marginLeft: 56 + 2 }}>
                  <TapeBrace x={riya[0].x} w={riya[2].x + riya[2].w - riya[0].x} label="104 marbles" />
                </div>
              </>
            );
          })()}
        </section>

        {q && (
          <section className="rounded-2xl border border-line bg-card p-4 text-sm text-ink" data-testid="attempt">
            {!found && <p>No question {q} in data/bank.</p>}
            {found && (
              <p>
                <span className="font-extrabold">{found.node}</span> · {found.file} · keyed answer {keyedText(found.row)}
              </p>
            )}
            {found && !lesson && <p>This question has no lesson in scripts.json.</p>}
            {result && result.tries.length === 0 && <p>No board serves {found?.node}.</p>}
            {found && result && result.tries.length > 0 && !livingGradeOn(gradeOfNode(found.node)) && (
              <p className="font-extrabold">Grade {gradeOfNode(found.node)} is not in LIVING_GRADES: children get the ordinary lesson.</p>
            )}
            {result?.tries.map((t) => (
              <p key={t.chapter + ':' + t.board}>
                {t.board}{found && t.chapter !== found.node ? ` (borrowed from ${t.chapter})` : ''}: {t.made ? (t.problems.length === 0 ? 'scene made' : 'scene has problems: ' + t.problems.join('; ')) : 'no scene (the ordinary lesson plays)'}
              </p>
            ))}
          </section>
        )}

        {found && lesson && (
          <div className="rounded-2xl border border-line bg-card p-4">
            <p className="mb-3 text-sm text-ink">{found.row.questionText}</p>
            <TeachPlayer
              key={q}
              questionId={q}
              initial={{ beats: lesson.beats, ...(result?.living ? { living: result.living } : {}) }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
