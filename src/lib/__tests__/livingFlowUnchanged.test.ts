import { createHash } from 'crypto';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { getTopicsForGrade } from '@/data/topicTree';
import { livingLessonFor } from '@/lib/living/registry';
import { FLOW_NODES, tidyEquation } from '@/lib/living/fromLesson';
import { buildLinearScene } from '@/lib/living/build/linear';
import { writesOf } from '@/lib/living/lessonParts';

/**
 * The guards for growing the equations (flow) board (29 Dec 2026, branch living-g5 at 7ed11ed):
 *
 *   1. Every Living lesson the flow board served before the extension comes out byte for
 *      byte the same. flow-lessons-before.json holds a SHA-256 of each lesson's JSON
 *      (scene, intro, story, ending), keyed by question id.
 *   2. In every chapter the flow board is opened to, every question some board served
 *      before is still served, by the same board. flow-chapters-before.json holds the
 *      board for every served Grade 5 question (all chapters, so a chapter opened later
 *      is guarded too).
 *   3. Every scene the linear generator made before, from any line of any lesson (all
 *      grades), is the same: flow-generator-before.json holds how many there were and one
 *      SHA-256 over all of them in order. Only lines in the notation the generator read
 *      before (digits, letters, + −, brackets) count: a line with a new sign (√) is a new
 *      shape, and the per-lesson guard above covers what reaches a child.
 *
 * A new shape or a newly opened chapter may only add lessons for questions that had none.
 *
 *   FLOW_SNAPSHOT_WRITE=1  rewrites both fixtures (only ever from the commit before the
 *                          extension; never to make this test pass).
 */

interface BankRow {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const DIR = path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures');
const LESSON_FIXTURE = path.join(DIR, 'flow-lessons-before.json');
const CHAPTER_FIXTURE = path.join(DIR, 'flow-chapters-before.json');
const GENERATOR_FIXTURE = path.join(DIR, 'flow-generator-before.json');

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

/** Every Grade 5 question served today: its board, and the hash of a flow lesson. */
function census(): { flow: Record<string, string>; boards: Record<string, { node: string; board: string }> } {
  const flow: Record<string, string> = {};
  const boards: Record<string, { node: string; board: string }> = {};
  for (const topic of getTopicsForGrade(5)) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', topic.id + '.json'), 'utf8')) as BankRow[];
    for (const row of rows) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const node = row.node ?? topic.id;
      const living = livingLessonFor(node, row.id, lesson.beats, keyed(row));
      if (!living) continue;
      const board = living.scene.board ?? 'flow';
      boards[row.id] = { node, board };
      if (board === 'flow' && node === 'gr5_equations') flow[row.id] = createHash('sha256').update(JSON.stringify(living)).digest('hex');
    }
  }
  return { flow, boards };
}

/** The characters the generator read before the extension. */
const OLD_NOTATION = /^[0-9a-zA-Z+−\-().\s=]+$/;

/** Every scene the generator makes from a lesson line, all lessons, in order: a count and one hash. */
function generatorDigest(): { scenes: number; sha256: string } {
  const h = createHash('sha256');
  let scenes = 0;
  for (const id of Object.keys(LESSONS).sort()) {
    for (const w of writesOf(LESSONS[id].beats)) {
      const equation = tidyEquation(w.text);
      if (!equation.includes('=') || !OLD_NOTATION.test(equation)) continue;
      const scene = buildLinearScene({ id, equation, firstSay: LESSONS[id].beats[w.beat].say });
      if (!scene) continue;
      scenes++;
      h.update(id + '\n' + JSON.stringify(scene) + '\n');
    }
  }
  return { scenes, sha256: h.digest('hex') };
}

vi.setConfig({ testTimeout: 120_000 });

describe('equations board: what was served before the extension is unchanged', () => {
  const now = census();
  const generator = generatorDigest();

  if (process.env.FLOW_SNAPSHOT_WRITE === '1') {
    writeFileSync(LESSON_FIXTURE, JSON.stringify(now.flow, null, 1) + '\n');
    writeFileSync(CHAPTER_FIXTURE, JSON.stringify(now.boards, null, 1) + '\n');
    writeFileSync(GENERATOR_FIXTURE, JSON.stringify(generator, null, 1) + '\n');
  }

  it('the fixtures exist and are not empty', () => {
    expect(existsSync(LESSON_FIXTURE)).toBe(true);
    expect(existsSync(CHAPTER_FIXTURE)).toBe(true);
    // 284 and 1900 (2 and 418 removed from the fixtures by id) until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(Object.keys(JSON.parse(readFileSync(LESSON_FIXTURE, 'utf8'))).length).toBeGreaterThanOrEqual(282);
    expect(Object.keys(JSON.parse(readFileSync(CHAPTER_FIXTURE, 'utf8'))).length).toBeGreaterThan(1700);
  });

  it('every flow lesson served before is still served, byte for byte the same', () => {
    const before = JSON.parse(readFileSync(LESSON_FIXTURE, 'utf8')) as Record<string, string>;
    const changed = Object.keys(before).filter((id) => now.flow[id] !== before[id]);
    expect(changed).toEqual([]);
  });

  it('every scene the generator made before, from any lesson line, is the same', () => {
    const before = JSON.parse(readFileSync(GENERATOR_FIXTURE, 'utf8')) as { scenes: number; sha256: string };
    expect(generator).toEqual(before);
  });

  it('in every chapter the flow board serves, each question served before keeps its board', () => {
    const before = JSON.parse(readFileSync(CHAPTER_FIXTURE, 'utf8')) as Record<string, { node: string; board: string }>;
    const moved = Object.entries(before)
      .filter(([, was]) => FLOW_NODES.has(was.node))
      .filter(([id, was]) => now.boards[id]?.board !== was.board)
      .map(([id, was]) => `${id} (${was.node}): ${was.board} → ${now.boards[id]?.board ?? 'none'}`);
    expect(moved).toEqual([]);
  });
});
