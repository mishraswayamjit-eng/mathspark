/**
 * Where Living Maths is available: for each Grade 5 topic and chapter, how many questions
 * play an animated "Explain it to me" lesson. Server only (it reads the switches).
 *
 * The numbers are counted ahead of time, by the very code that serves the scenes
 * (`livingLessonFor` over every bank question, through the census), into
 * src/data/livingAvailability.json. That file is bundled with the app, so a request does
 * no counting: the view below is worked out once per set of switches and kept in memory.
 * src/lib/__tests__/livingAvailability.test.ts fails when the file no longer matches what
 * the boards serve (regenerate it with LIVING_MAP_WRITE=1, see that test).
 *
 * Switches:
 *   - LIVING_MATHS=off: nothing is available, so every screen that asks shows nothing.
 *   - `ai_generated` and `ipm_textbook` questions count only when their serve switches
 *     are on (the same switches as `aiSourceFilter` in src/lib/db.ts, which decides what
 *     practice can serve), so a chapter never claims more than practice can show.
 *
 * Counts only: nothing here serves, grades, scores or saves.
 */

import data from '@/data/livingAvailability.json';
import { getTopicsForGrade, type TopicNode } from '@/data/topicTree';
import { livingMathsOn } from '@/lib/living/fromLesson';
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

const FILE = data as unknown as AvailabilityFile;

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

let memo: { key: string; value: LivingAvailability | null } | null = null;

function counted(c: SourceCounts, ai: boolean, textbook: boolean): number {
  return c.real + (ai ? c.ai : 0) + (textbook ? c.textbook : 0);
}

/** The Grade 5 map with today's switches; null when Living Maths is switched off. */
export function livingAvailability(): LivingAvailability | null {
  const on = livingMathsOn();
  const ai = isAiQuestionsServeEnabled();
  const textbook = isAiTextbookServeEnabled();
  const key = `${on}|${ai}|${textbook}`;
  if (memo && memo.key === key) return memo.value;

  let value: LivingAvailability | null = null;
  if (on) {
    const topics: TopicLiving[] = [];
    let served = 0;
    let questions = 0;
    const nodes: TopicNode[] = getTopicsForGrade(FILE.grade);
    for (const node of nodes) {
      const t = Object.prototype.hasOwnProperty.call(FILE.topics, node.id) ? FILE.topics[node.id] : null;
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
    value = { grade: FILE.grade, topics, served, questions };
  }
  memo = { key, value };
  return value;
}

/** One topic's availability, or null (switched off, another grade, or none in it). */
export function livingForTopic(nodeId: string): TopicLiving | null {
  const map = livingAvailability();
  if (!map) return null;
  for (const t of map.topics) if (t.nodeId === nodeId) return t;
  return null;
}

/**
 * The counted file as it is, every source and board, ignoring the switches. For the
 * developer gallery only: never show this to a child.
 */
export function livingAvailabilityFile(): AvailabilityFile {
  return FILE;
}

/** Tests only: forget the worked-out view (after changing a switch). */
export function clearLivingAvailabilityMemo(): void {
  memo = null;
}
