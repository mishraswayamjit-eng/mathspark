/**
 * Where Living Maths is available: for each topic and chapter of a grade, how many questions
 * play an animated "Explain it to me" lesson. Server only (it reads the switches).
 *
 * The numbers are counted ahead of time, by the very code that serves the scenes
 * (`livingLessonFor` over every bank question, through the census), one file per grade:
 * src/data/livingAvailability.json (Grade 5) and src/data/livingAvailabilityG4.json (Grade 4,
 * counted with Grade 4 open). The files are bundled with the app, so a request does no
 * counting: each view below is worked out once per grade and set of switches and kept in
 * memory. src/lib/__tests__/livingAvailability.test.ts (Grade 5) and
 * src/lib/__tests__/livingCensusG4.test.ts (Grade 4) fail when a file no longer matches what
 * the boards serve (regenerate with LIVING_MAP_WRITE=1, see those tests).
 *
 * Switches:
 *   - LIVING_MATHS=off: nothing is available, so every screen that asks shows nothing.
 *   - LIVING_GRADES (default 5): only the grades listed are available; any other grade's
 *     screens show nothing, exactly as if it had no map.
 *   - `ai_generated` and `ipm_textbook` questions count only when their serve switches
 *     are on (the same switches as `aiSourceFilter` in src/lib/db.ts, which decides what
 *     practice can serve), so a chapter never claims more than practice can show.
 *
 * Counts only: nothing here serves, grades, scores or saves.
 */

import data from '@/data/livingAvailability.json';
import dataG4 from '@/data/livingAvailabilityG4.json';
import { getTopicsForGrade, type TopicNode } from '@/data/topicTree';
import { livingGradeOn, livingGrades } from '@/lib/living/fromLesson';
import { gradeOfNode } from '@/lib/living/grades';
import { isAiQuestionsServeEnabled, isAiTextbookServeEnabled } from '@/lib/llm/featureFlags';

/* ── The counted file's shape (written by scripts/living/availability.ts) ── */

/** Questions by where they come from (the app's serve switches split them this way). */
export interface SourceCounts {
  /** Every other source: past papers, worksheets, the authored bank, variants. Always served. */
  real: number;
  /** `ai_generated`: served only with AI_QUESTIONS_SERVE on. */
  ai: number;
  /** `ipm_textbook`: served only with AI_TEXTBOOK_SERVE on. */
  textbook: number;
}

export interface TopicAvailability {
  /** Bank questions in the topic. */
  questions: SourceCounts;
  /** Of those, the ones with a Living Maths scene. */
  served: SourceCounts;
  /** Served questions per board, every source together (developer gallery only). */
  boards: Record<string, number>;
  /** Served questions per chapter id, in teaching order; empty for a topic with no chapter map. */
  chapters: Record<string, SourceCounts>;
}

export interface AvailabilityFile {
  grade: number;
  topics: Record<string, TopicAvailability>;
}

/** The counted file for each grade that has one. */
const FILES: Readonly<Record<number, AvailabilityFile>> = {
  5: data as unknown as AvailabilityFile,
  4: dataG4 as unknown as AvailabilityFile,
};

function fileFor(grade: number): AvailabilityFile | null {
  return Object.prototype.hasOwnProperty.call(FILES, grade) ? FILES[grade] : null;
}

/** One topic's availability, with the switches applied. */
export interface TopicLiving {
  nodeId: string;
  /** Questions in the topic that practice can serve. */
  questions: number;
  /** Of those, the ones with an animated explanation (more than 0). */
  served: number;
  /** Animated explanations per chapter id (only chapters with at least one). */
  chapters: Record<string, number>;
}

export interface LivingAvailability {
  grade: number;
  /** Every topic with at least one animated explanation, in topic-tree order. */
  topics: TopicLiving[];
  /** All of them together. */
  served: number;
  questions: number;
}

const memo = new Map<string, LivingAvailability | null>();

function counted(c: SourceCounts, ai: boolean, textbook: boolean): number {
  return c.real + (ai ? c.ai : 0) + (textbook ? c.textbook : 0);
}

/**
 * One grade's map with today's switches (Grade 5 when no grade is given); null when Living
 * Maths is switched off, the grade is not in LIVING_GRADES, or the grade has no map.
 */
export function livingAvailability(grade = 5): LivingAvailability | null {
  const file = fileFor(grade);
  const on = livingGradeOn(grade) && file !== null;
  const ai = isAiQuestionsServeEnabled();
  const textbook = isAiTextbookServeEnabled();
  const key = `${grade}|${on}|${ai}|${textbook}`;
  if (memo.has(key)) return memo.get(key) ?? null;

  let value: LivingAvailability | null = null;
  if (on && file) {
    const topics: TopicLiving[] = [];
    let served = 0;
    let questions = 0;
    const nodes: TopicNode[] = getTopicsForGrade(file.grade);
    for (const node of nodes) {
      const t = Object.prototype.hasOwnProperty.call(file.topics, node.id) ? file.topics[node.id] : null;
      if (!t) continue;
      const n = counted(t.served, ai, textbook);
      if (n === 0) continue;
      const chapters: Record<string, number> = {};
      for (const id of Object.keys(t.chapters)) {
        const c = counted(t.chapters[id], ai, textbook);
        if (c > 0) chapters[id] = c;
      }
      const q = counted(t.questions, ai, textbook);
      topics.push({ nodeId: node.id, questions: q, served: n, chapters });
      served += n;
      questions += q;
    }
    value = { grade: file.grade, topics, served, questions };
  }
  memo.set(key, value);
  return value;
}

/** The map of every grade Living Maths is open to (LIVING_GRADES), smallest grade first. */
export function livingAvailabilityByGrade(): LivingAvailability[] {
  const out: LivingAvailability[] = [];
  for (const grade of livingGrades()) {
    const map = livingAvailability(grade);
    if (map) out.push(map);
  }
  return out;
}

/** One topic's availability, or null (switched off, its grade not open, or none in it). */
export function livingForTopic(nodeId: string): TopicLiving | null {
  const grade = gradeOfNode(nodeId);
  if (grade === null) return null;
  const map = livingAvailability(grade);
  if (!map) return null;
  for (const t of map.topics) if (t.nodeId === nodeId) return t;
  return null;
}

/**
 * A grade's counted file as it is (Grade 5 when no grade is given), every source and board,
 * ignoring the switches; null for a grade with no file. For the developer gallery only:
 * never show this to a child.
 */
export function livingAvailabilityFile(grade = 5): AvailabilityFile | null {
  return fileFor(grade);
}

/** The grades with a counted file, smallest first (developer gallery). */
export function livingMapGrades(): number[] {
  return Object.keys(FILES).map(Number).sort((a, b) => a - b);
}

/** Tests only: forget the worked-out views (after changing a switch). */
export function clearLivingAvailabilityMemo(): void {
  memo.clear();
}
