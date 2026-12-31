/**
 * The Living Maths census for one grade: for every topic, how many bank questions there
 * are, how many have an ordinary "Explain it to me" lesson, and how many get a Living
 * lesson from each board (livingLessonFor, exactly as the app asks). Used by
 * src/lib/__tests__/livingCensus.test.ts, which asserts floors and, with CENSUS_WRITE=1,
 * writes design/living-maths/G5-CENSUS.md. src/lib/__tests__/livingCensusG4.test.ts runs
 * it for Grade 4, both with the default switches (nothing served) and with Grade 4 open,
 * where each Grade 4 topic borrows the Grade 5 chapters in src/lib/living/borrowed.ts
 * (the registry does the borrowing); it writes design/living-maths/G4-CENSUS.md.
 *
 * Reads only data/bank and the offline lessons. No database, no model, no network.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { getTopicsForGrade } from '@/data/topicTree';
import { teachFor } from '@/lib/teach/lookup';
import { livingGrades } from '@/lib/living/fromLesson';
import { BOARDS, livingLessonWithChapter } from '@/lib/living/registry';
import type { TeachBeat } from '@/lib/teach/types';

export interface CensusQuestion {
  id: string;
  node: string;
  source: string;
  questionText: string;
  questionLatex: string;
  options: string[];
  keyed: string;
  /** The ordinary lesson's beats, or null when the question has none. */
  beats: TeachBeat[] | null;
  /** The board whose Living lesson the app would play, or null. */
  board: string | null;
  /**
   * When no board serves it: the first board that would make a sound scene if it were
   * allowed in this chapter (its `nodes` gate ignored), or null. Planning only: the app
   * never does this.
   */
  ungated: string | null;
  /**
   * When `board` came from a borrowed chapter (a Grade 4 topic, src/lib/living/borrowed.ts):
   * the Grade 5 chapter whose boards made it. Absent for a board's own chapter.
   */
  persona?: string;
}

export interface CensusOptions {
  /**
   * The grades open to Living Maths for this count (default: the switches, `livingGrades()`,
   * exactly as the app serves). Pass `[4, 5]` to count Grade 4 as it would be served with
   * LIVING_GRADES=5,4.
   */
  grades?: readonly number[];
}

/** The first board, ignoring which chapters each serves, that makes a sound Living lesson. */
function ungatedBoard(node: string, id: string, beats: TeachBeat[], keyed: string): string | null {
  for (const b of BOARDS) {
    if (b.nodes.has(node)) continue;
    try {
      const lesson = b.fromLesson(id, beats, keyed, node);
      if (lesson && b.problems(lesson.scene).length === 0) return b.board;
    } catch {
      // A board meeting a chapter it was never written for may trip; that is a refusal here.
    }
  }
  return null;
}

export interface TopicCensus {
  node: string;
  name: string;
  questions: number;
  withLesson: number;
  served: number;
  byBoard: Record<string, number>;
}

interface BankRow {
  id: string;
  node?: string;
  source?: string;
  questionText?: string;
  questionLatex?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

/** Every bank question of a grade, with its lesson and the board that serves it. */
export function censusQuestions(grade: number, opts: CensusOptions = {}): CensusQuestion[] {
  const grades = opts.grades ?? livingGrades();
  const out: CensusQuestion[] = [];
  for (const topic of getTopicsForGrade(grade)) {
    const file = path.join(process.cwd(), 'data', 'bank', `grade${grade}`, `${topic.id}.json`);
    let rows: BankRow[];
    try {
      rows = JSON.parse(readFileSync(file, 'utf8')) as BankRow[];
    } catch {
      rows = [];
    }
    for (const row of rows) {
      const node = row.node ?? topic.id;
      const lesson = teachFor(row.id);
      const keyed = keyedText(row);
      const found = lesson ? livingLessonWithChapter(node, row.id, lesson.beats, keyed, grades) : null;
      const living = found ? found.lesson : null;
      out.push({
        id: row.id,
        node,
        source: row.source ?? '',
        questionText: row.questionText ?? '',
        questionLatex: row.questionLatex ?? '',
        options: row.options.map((o) => o.text),
        keyed,
        beats: lesson ? lesson.beats : null,
        board: living ? (living.scene.board ?? 'flow') : null,
        ungated: lesson && !living ? ungatedBoard(node, row.id, lesson.beats, keyed) : null,
        ...(found && found.chapter !== node ? { persona: found.chapter } : {}),
      });
    }
  }
  return out;
}

/** The per-topic table, in the topic tree's order. */
export function censusTable(grade: number, qs: CensusQuestion[]): TopicCensus[] {
  return getTopicsForGrade(grade).map((t) => {
    const mine = qs.filter((q) => q.node === t.id);
    const byBoard: Record<string, number> = {};
    for (const q of mine) if (q.board) byBoard[q.board] = (byBoard[q.board] ?? 0) + 1;
    return {
      node: t.id,
      name: t.name,
      questions: mine.length,
      withLesson: mine.filter((q) => q.beats).length,
      served: mine.filter((q) => q.board).length,
      byBoard,
    };
  });
}
