/**
 * Which skill-drill questions a child of one grade is given.
 *
 * The drill bank (data/skill-drills.json) was built with "no grade boundaries":
 * a level whose gradeRange covers Grade 4 also holds questions first written for
 * Grades 6 to 9. Each drill question keeps the grade it came from
 * (`originalGrade`), so the band is decided from that.
 *
 * The band rule (owner decision, 1 Jan 2027): a drill question is in a child's band
 * when it was written for their grade, for one grade below, or for one grade above
 * (a stretch, never more). Grade 4 gets Grades 3-5, Grade 5 gets Grades 4-6. The
 * same rule holds for every grade. (Before: any lower grade, so a Grade 5 drill could
 * hold a Grade 2 question.)
 *
 * A question is also never given when its answer cannot be checked against the
 * question bank (src/data/drillUnverified.ts): it is no longer in the bank, the
 * bank keys a different answer, or the bank has reworded it; nor when the bank holds it
 * back (src/lib/heldBack.ts: its notes contradict its key). Nor when it has no
 * real help for a child who is stuck (src/lib/drillHelp.ts): no real hint, or no
 * worked solution (a single step "The answer is C.").
 *
 * Levels are still the ones whose gradeRange covers the grade. When a level has
 * questions that cannot be given, its sessions are rebuilt from the ones that can: in the bank's own order, each question once, ten to a session (the
 * drill page scores out of ten). A few left over at the end are not used. A
 * level where every question can be given keeps its sessions as they are.
 *
 * Pure: no file or network access. Safe to import anywhere.
 */

import { gradeInRange } from '@/lib/sharedUtils';
import { DRILL_IDS_COPY_DIFFERS, DRILL_IDS_KEY_DIFFERS, DRILL_IDS_NOT_IN_BANK } from '@/data/drillUnverified';
import { drillQuestionHasHelp } from '@/lib/drillHelp';
import { isHeldBackQuestion } from '@/lib/heldBack';

/** How many grades above the child's own grade a drill question may come from. */
export const DRILL_GRADES_ABOVE = 1;

/** How many grades below the child's own grade a drill question may come from. */
export const DRILL_GRADES_BELOW = 1;

/** Questions in one drill session; the drill page scores out of this. */
export const DRILL_SESSION_SIZE = 10;

export interface DrillQuestionRow {
  questionNumber: number;
  sourceId: string;
  originalGrade: number;
  correctAnswer: string;
  [key: string]: unknown;
}

export interface DrillSessionRow {
  sessionId: string;
  topicId: string;
  levelId: string;
  sessionNumber: number;
  gradeRange?: unknown;
  totalQuestions: number;
  questions: DrillQuestionRow[];
  answerKey: Record<string, string>;
  [key: string]: unknown;
}

export interface DrillLevelRow {
  gradeRange?: unknown;
  sessionsAvailable?: number;
  sessionIds?: string[];
  questionPoolSize?: number;
  [key: string]: unknown;
}

export interface DrillTopicRow {
  levels?: Record<string, DrillLevelRow>;
  [key: string]: unknown;
}

export interface DrillData {
  meta: Record<string, unknown>;
  topics: Record<string, DrillTopicRow>;
  sessions: DrillSessionRow[];
}

/** True when a question written for `originalGrade` is in the band of a `grade` child. */
export function inDrillBand(originalGrade: unknown, grade: number): boolean {
  return (
    typeof originalGrade === 'number'
    && originalGrade >= grade - DRILL_GRADES_BELOW
    && originalGrade <= grade + DRILL_GRADES_ABOVE
  );
}

const UNVERIFIED = new Set<string>([...DRILL_IDS_NOT_IN_BANK, ...DRILL_IDS_KEY_DIFFERS, ...DRILL_IDS_COPY_DIFFERS]);

/** drillQuestionHasHelp per question object (the data is loaded once and kept). */
const HAS_HELP = new WeakMap<object, boolean>();

function hasHelp(q: DrillQuestionRow): boolean {
  let known = HAS_HELP.get(q);
  if (known === undefined) {
    known = drillQuestionHasHelp({ hints: q.hints, stepByStep: q.stepByStep });
    HAS_HELP.set(q, known);
  }
  return known;
}

/**
 * True when a drill question's answer cannot be checked against the question bank, or the
 * bank holds that question back until a person resolves it (src/lib/heldBack.ts).
 */
export function isUnverifiedDrillQuestion(sourceId: string): boolean {
  return UNVERIFIED.has(sourceId) || isHeldBackQuestion(sourceId);
}

/** True when a drill question may be given to a `grade` child: in band, with a checked answer and real help. */
export function servableDrillQuestion(q: DrillQuestionRow, grade: number): boolean {
  return inDrillBand(q.originalGrade, grade) && !isUnverifiedDrillQuestion(q.sourceId) && hasHelp(q);
}

/**
 * The sessions of one level for a child of `grade`, in order and numbered from 1.
 * Empty when the level is not made for the grade or has too few questions in band.
 */
export function drillSessionsForGrade(
  data: DrillData,
  topicId: string,
  levelId: string,
  grade: number,
): DrillSessionRow[] {
  const source: DrillSessionRow[] = [];
  for (let i = 0; i < data.sessions.length; i++) {
    const s = data.sessions[i];
    if (s.topicId === topicId && s.levelId === levelId && gradeInRange(s.gradeRange, grade)) source.push(s);
  }
  source.sort((a, b) => a.sessionNumber - b.sessionNumber);

  let allServable = true;
  for (let i = 0; i < source.length && allServable; i++) {
    for (let k = 0; k < source[i].questions.length; k++) {
      if (!servableDrillQuestion(source[i].questions[k], grade)) { allServable = false; break; }
    }
  }
  if (allServable) return source;

  // Rebuild: the questions that can be given, in the bank's order, each once.
  const seen = new Set<string>();
  const pool: DrillQuestionRow[] = [];
  for (let i = 0; i < source.length; i++) {
    for (let k = 0; k < source[i].questions.length; k++) {
      const q = source[i].questions[k];
      if (!servableDrillQuestion(q, grade) || seen.has(q.sourceId)) continue;
      seen.add(q.sourceId);
      pool.push(q);
    }
  }

  const out: DrillSessionRow[] = [];
  const whole = Math.floor(pool.length / DRILL_SESSION_SIZE);
  for (let n = 0; n < whole; n++) {
    const questions: DrillQuestionRow[] = [];
    const answerKey: Record<string, string> = {};
    for (let k = 0; k < DRILL_SESSION_SIZE; k++) {
      const q = pool[n * DRILL_SESSION_SIZE + k];
      const number = k + 1;
      questions.push({ ...q, questionNumber: number, progressPosition: number * 10 });
      answerKey[String(number)] = q.correctAnswer;
    }
    const num = String(n + 1).padStart(2, '0');
    out.push({
      ...source[0],
      sessionId: `DRILL_${topicId}_${levelId}_g${grade}_s${num}`,
      sessionNumber: n + 1,
      totalQuestions: DRILL_SESSION_SIZE,
      questions,
      answerKey,
    });
  }
  return out;
}

/**
 * The drill topics for a child of `grade`: only levels made for the grade that
 * still have a session once the band is applied, with their session counts as
 * the child will see them. Topics left with no level are dropped.
 */
export function drillTopicsForGrade(data: DrillData, grade: number): Record<string, DrillTopicRow> {
  const topics: Record<string, DrillTopicRow> = {};
  const topicIds = Object.keys(data.topics);
  for (let t = 0; t < topicIds.length; t++) {
    const key = topicIds[t];
    const topic = data.topics[key];
    const levels = topic.levels;
    if (!levels) {
      topics[key] = topic;
      continue;
    }
    const kept: Record<string, DrillLevelRow> = {};
    const levelIds = Object.keys(levels);
    for (let l = 0; l < levelIds.length; l++) {
      const level = levels[levelIds[l]];
      if (!gradeInRange(level.gradeRange, grade)) continue;
      const sessions = drillSessionsForGrade(data, key, levelIds[l], grade);
      if (sessions.length === 0) continue;
      kept[levelIds[l]] = {
        ...level,
        sessionsAvailable: sessions.length,
        sessionIds: sessions.map((s) => s.sessionId),
      };
    }
    if (Object.keys(kept).length > 0) topics[key] = { ...topic, levels: kept };
  }
  return topics;
}

/**
 * The level a topic page or Home links to for one drill topic: the lowest level
 * the child is shown. It is always open (src/lib/drillUnlock.ts). Null when the
 * child is shown no level of the topic.
 */
export function lowestDrillLevelForGrade(data: DrillData, topicId: string, grade: number): string | null {
  const topic = drillTopicsForGrade(data, grade)[topicId];
  if (!topic || !topic.levels) return null;
  const ids = Object.keys(topic.levels).sort();
  return ids.length > 0 ? ids[0] : null;
}
