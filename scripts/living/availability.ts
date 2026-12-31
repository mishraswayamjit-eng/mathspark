/**
 * Builds the Living Maths availability map (src/data/livingAvailability.json): for each
 * Grade 5 topic and each of its chapters, how many bank questions get a Living Maths
 * scene. It counts with the census (./census.ts), which asks `livingLessonFor` exactly as
 * the lesson route does, and puts each question in its chapter with `chapterFor`, exactly
 * as Pick a chapter does. Nothing here decides what is served: it only counts.
 *
 * Counts are split by source, because the app serves `ai_generated` and `ipm_textbook`
 * questions only when their own switches are on (`aiSourceFilter` in src/lib/db.ts);
 * src/lib/livingAvailability.ts adds the parts that are switched on at request time.
 *
 * Written by src/lib/__tests__/livingAvailability.test.ts with LIVING_MAP_WRITE=1. The
 * same test fails when the file no longer matches what the boards serve.
 * Reads only data/bank and the offline lessons. No database, no model, no network.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { getTopicsForGrade } from '@/data/topicTree';
import { chapterFor, chaptersForNode } from '@/lib/chapters';
import type { AvailabilityFile, SourceCounts, TopicAvailability } from '@/lib/livingAvailability';
import type { CensusQuestion } from './census';

type SourceKey = keyof SourceCounts;

function sourceKey(source: string): SourceKey {
  if (source === 'ai_generated') return 'ai';
  if (source === 'ipm_textbook') return 'textbook';
  return 'real';
}

const zero = (): SourceCounts => ({ real: 0, ai: 0, textbook: 0 });

/** Each bank row's subTopic, by id (the census does not carry it; Pick a chapter reads it). */
function subTopics(grade: number): Map<string, string> {
  const out = new Map<string, string>();
  for (const topic of getTopicsForGrade(grade)) {
    const file = path.join(process.cwd(), 'data', 'bank', `grade${grade}`, `${topic.id}.json`);
    let rows: Array<{ id: string; subTopic?: string }> = [];
    try {
      rows = JSON.parse(readFileSync(file, 'utf8')) as Array<{ id: string; subTopic?: string }>;
    } catch {
      rows = [];
    }
    for (const r of rows) out.set(r.id, r.subTopic ?? '');
  }
  return out;
}

/** The map for one grade, from the census's questions (censusQuestions(grade)). */
export function buildAvailability(grade: number, qs: CensusQuestion[]): AvailabilityFile {
  const subs = subTopics(grade);
  const topics: Record<string, TopicAvailability> = {};
  for (const t of getTopicsForGrade(grade)) {
    const chapters: Record<string, SourceCounts> = {};
    for (const c of chaptersForNode(t.id)) chapters[c.id] = zero();
    topics[t.id] = { questions: zero(), served: zero(), boards: {}, chapters };
  }
  for (const q of qs) {
    const topic = topics[q.node];
    if (!topic) continue;
    const key = sourceKey(q.source);
    topic.questions[key] += 1;
    if (!q.board) continue;
    topic.served[key] += 1;
    topic.boards[q.board] = (topic.boards[q.board] ?? 0) + 1;
    const chapter = chapterFor({
      node: q.node,
      subTopic: subs.get(q.id) ?? '',
      questionText: q.questionText,
      questionLatex: q.questionLatex,
    });
    if (chapter && topic.chapters[chapter.id]) topic.chapters[chapter.id][key] += 1;
  }
  // Boards in a stable order (most served first, then by name), so the file diffs cleanly.
  for (const id of Object.keys(topics)) {
    const b = topics[id].boards;
    const sorted: Record<string, number> = {};
    for (const name of Object.keys(b).sort((x, y) => b[y] - b[x] || (x < y ? -1 : 1))) sorted[name] = b[name];
    topics[id].boards = sorted;
  }
  return { grade, topics };
}
