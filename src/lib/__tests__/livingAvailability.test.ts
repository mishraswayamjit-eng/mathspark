/**
 * The Living Maths availability map (src/data/livingAvailability.json, read through
 * src/lib/livingAvailability.ts): per Grade 5 topic and chapter, how many questions get a
 * Living Maths scene.
 *
 * The file is counted by the census (livingLessonFor over every bank question, as the
 * lesson route asks) and must match it exactly: when a board grows or shrinks, this test
 * fails until the file is written again with
 *
 *   LIVING_MAP_WRITE=1 node "../../../node_modules/vitest/vitest.mjs" run src/lib/__tests__/livingAvailability.test.ts
 *
 * (from the worktree root; `npx vitest run …` in the main checkout). Its totals must also
 * equal the measured coverage table in design/living-maths/G5-CENSUS.md.
 */

import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { chaptersForNode } from '@/lib/chapters';
import { censusQuestions, censusTable, type TopicCensus } from '../../../scripts/living/census';
import { buildAvailability } from '../../../scripts/living/availability';
import {
  clearLivingAvailabilityMemo,
  livingAvailability,
  livingAvailabilityFile,
  livingForTopic,
  type AvailabilityFile,
  type SourceCounts,
} from '@/lib/livingAvailability';

const FILE = path.join(process.cwd(), 'src', 'data', 'livingAvailability.json');
const CENSUS_DOC = path.join(process.cwd(), 'design', 'living-maths', 'G5-CENSUS.md');

const all = (c: SourceCounts) => c.real + c.ai + c.textbook;

/** Served per topic, as the census document's coverage table measured it. */
function censusDocServed(): Record<string, number> {
  const out: Record<string, number> = {};
  const text = readFileSync(CENSUS_DOC, 'utf8');
  const re = /^\| [^|]+ \| `(gr5_[a-z0-9]+)` \| (\d+) \| (\d+) \| (\d+) \|/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out[m[1]] = Number(m[4]);
  return out;
}

const SWITCHES = ['LIVING_MATHS', 'AI_QUESTIONS_SERVE', 'AI_TEXTBOOK_SERVE'] as const;
const saved: Record<string, string | undefined> = {};
for (const k of SWITCHES) saved[k] = process.env[k];

function setSwitches(values: Partial<Record<(typeof SWITCHES)[number], string>>): void {
  for (const k of SWITCHES) {
    if (values[k] === undefined) delete process.env[k];
    else process.env[k] = values[k];
  }
  clearLivingAvailabilityMemo();
}

describe('Living Maths availability map, Grade 5', () => {
  let built: AvailabilityFile;
  let table: TopicCensus[];

  beforeAll(() => {
    const qs = censusQuestions(5);
    table = censusTable(5, qs);
    built = buildAvailability(5, qs);
    if (process.env.LIVING_MAP_WRITE === '1') writeFileSync(FILE, JSON.stringify(built, null, 2) + '\n');
  }, 120000);

  afterEach(() => {
    for (const k of SWITCHES) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    clearLivingAvailabilityMemo();
  });

  it('the file matches what the boards serve today (else write it again: see the top of this test)', () => {
    const onDisk = JSON.parse(readFileSync(FILE, 'utf8')) as AvailabilityFile;
    expect(onDisk).toEqual(built);
    expect(livingAvailabilityFile()).toEqual(onDisk);
  });

  it('has every Grade 5 topic, and its totals equal the census for every one', () => {
    const nodes = getTopicsForGrade(5).map((t) => t.id);
    expect(Object.keys(built.topics)).toEqual(nodes);
    const doc = censusDocServed();
    expect(Object.keys(doc).sort()).toEqual([...nodes].sort());
    for (const t of table) {
      const mine = built.topics[t.node];
      expect(all(mine.served), `${t.node} served`).toBe(t.served);
      expect(all(mine.served), `${t.node} against G5-CENSUS.md`).toBe(doc[t.node]);
      expect(all(mine.questions), `${t.node} questions`).toBe(t.questions);
      expect(Object.values(mine.boards).reduce((a, b) => a + b, 0)).toBe(t.served);
    }
  });

  it('puts every served question in one of its topic’s chapters, where chapters cover the topic', () => {
    for (const node of Object.keys(built.topics)) {
      const t = built.topics[node];
      const chapters = chaptersForNode(node).map((c) => c.id);
      expect(Object.keys(t.chapters)).toEqual(chapters);
      if (chapters.length === 0) continue;
      const sum = { real: 0, ai: 0, textbook: 0 };
      for (const c of Object.values(t.chapters)) {
        sum.real += c.real;
        sum.ai += c.ai;
        sum.textbook += c.textbook;
      }
      expect(sum, node).toEqual(t.served);
    }
  });

  it('with every source switched on, the view serves the census totals', () => {
    setSwitches({ AI_QUESTIONS_SERVE: 'true', AI_TEXTBOOK_SERVE: 'true' });
    const map = livingAvailability();
    expect(map).not.toBeNull();
    if (!map) return;
    expect(map.served).toBe(table.reduce((a, t) => a + t.served, 0));
    expect(map.topics.map((t) => t.nodeId)).toEqual(table.filter((t) => t.served > 0).map((t) => t.node));
    for (const t of map.topics) {
      const chapterSum = Object.values(t.chapters).reduce((a, b) => a + b, 0);
      if (chaptersForNode(t.nodeId).length > 0) expect(chapterSum, t.nodeId).toBe(t.served);
      expect(t.served).toBeLessThanOrEqual(t.questions);
    }
  });

  it('leaves out AI-written and imported-textbook questions while their switches are off', () => {
    setSwitches({});
    const map = livingAvailability();
    expect(map).not.toBeNull();
    if (!map) return;
    let real = 0;
    for (const node of Object.keys(built.topics)) real += built.topics[node].served.real;
    expect(map.served).toBe(real);
    const fractions = livingForTopic('gr5_fractions');
    expect(fractions?.served).toBe(built.topics.gr5_fractions.served.real);
    expect(fractions?.questions).toBe(built.topics.gr5_fractions.questions.real);
  });

  it('the kill switch empties it', () => {
    setSwitches({ LIVING_MATHS: 'off', AI_QUESTIONS_SERVE: 'true', AI_TEXTBOOK_SERVE: 'true' });
    expect(livingAvailability()).toBeNull();
    expect(livingForTopic('gr5_equations')).toBeNull();
    setSwitches({ LIVING_MATHS: ' OFF ' });
    expect(livingAvailability()).toBeNull();
    setSwitches({});
    expect(livingForTopic('gr5_equations')?.served).toBeGreaterThan(0);
  });

  it('knows nothing of other grades or unknown topics', () => {
    setSwitches({});
    expect(livingForTopic('gr4_fractions')).toBeNull();
    expect(livingForTopic('no_such_topic')).toBeNull();
  });
});
