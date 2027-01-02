import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { drillSessionsForGrade, drillTopicsForGrade, type DrillData } from '../drillBand';
import { DRILL_IDS_COPY_DIFFERS, DRILL_IDS_KEY_DIFFERS, DRILL_IDS_NOT_IN_BANK } from '@/data/drillUnverified';
import { isLetterOnlyStep, isPlaceholderHint, realHints, realSteps } from '../drillHelp';

/**
 * Drill questions are copies of bank questions. A copy is given to a child only
 * when the bank still has the question with the same keyed answer.
 */

interface Option { id: string; text: string }
interface Row {
  id?: string;
  sourceId?: string;
  questionText?: string;
  questionLatex?: string;
  options: Option[];
  correctAnswer: string;
  hints?: string[];
  stepByStep?: { text?: string; latex?: string }[];
}

const ROOT = process.cwd();
const DRILLS = JSON.parse(readFileSync(path.join(ROOT, 'data', 'skill-drills.json'), 'utf8')) as DrillData;

const BANK = new Map<string, Row>();
for (const dir of readdirSync(path.join(ROOT, 'data', 'bank'))) {
  if (!/^grade\d$/.test(dir)) continue;
  for (const file of readdirSync(path.join(ROOT, 'data', 'bank', dir))) {
    if (!file.endsWith('.json')) continue;
    const rows = JSON.parse(readFileSync(path.join(ROOT, 'data', 'bank', dir, file), 'utf8')) as Row[];
    for (const r of rows) if (r.id) BANK.set(r.id, r);
  }
}

function keyedText(r: Row): string | null {
  const o = r.options.find((x) => x.id === r.correctAnswer);
  return o ? o.text.replace(/\s+/g, ' ').trim() : null;
}

const oneLine = (t: string | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();

/** Same question text, LaTeX and choices (ids and texts, in order). */
function sameWording(a: Row, b: Row): boolean {
  if (oneLine(a.questionText) !== oneLine(b.questionText)) return false;
  if (oneLine(a.questionLatex) !== oneLine(b.questionLatex)) return false;
  const opts = (r: Row) => r.options.map((o) => `${o.id}:${oneLine(o.text)}`).join('|');
  return opts(a) === opts(b);
}

/** Works the three lists out from the files, over every copy of every drill question. */
function unverified(): { notInBank: string[]; keyDiffers: string[]; copyDiffers: string[] } {
  const notInBank = new Set<string>();
  const keyDiffers = new Set<string>();
  const copyDiffers = new Set<string>();
  for (const s of DRILLS.sessions) {
    for (const q of s.questions as unknown as Row[]) {
      const id = q.sourceId as string;
      const bank = BANK.get(id);
      if (!bank) notInBank.add(id);
      else if (keyedText(bank) !== keyedText(q)) keyDiffers.add(id);
      else if (!sameWording(bank, q)) copyDiffers.add(id);
    }
  }
  return {
    notInBank: Array.from(notInBank).sort(),
    keyDiffers: Array.from(keyDiffers).sort(),
    copyDiffers: Array.from(copyDiffers).sort(),
  };
}

/** Every drill question a child of some grade can be given, with where it is served. */
function served(): { where: string; q: Row }[] {
  const out: { where: string; q: Row }[] = [];
  for (let grade = 2; grade <= 9; grade++) {
    const topics = drillTopicsForGrade(DRILLS, grade);
    for (const topicId of Object.keys(topics)) {
      for (const levelId of Object.keys(topics[topicId].levels || {})) {
        for (const s of drillSessionsForGrade(DRILLS, topicId, levelId, grade)) {
          for (const q of s.questions as unknown as Row[]) out.push({ where: `G${grade} ${s.sessionId} ${q.sourceId}`, q });
        }
      }
    }
  }
  return out;
}

describe('drill copies against the question bank', () => {
  const found = unverified();

  it('lists every drill question that is not in the bank', () => {
    expect([...DRILL_IDS_NOT_IN_BANK].sort()).toEqual(found.notInBank);
  });

  it('lists every drill question whose keyed answer differs from the bank', () => {
    expect([...DRILL_IDS_KEY_DIFFERS].sort()).toEqual(found.keyDiffers);
  });

  it('lists every drill question the bank has reworded (same key)', () => {
    expect([...DRILL_IDS_COPY_DIFFERS].sort()).toEqual(found.copyDiffers);
  });

  it('never gives a child a drill question in wording the bank no longer has', () => {
    for (const { where, q } of served()) {
      expect(sameWording(q, BANK.get(q.sourceId as string) as Row), where).toBe(true);
    }
  });

  it('never gives a child a drill question without the bank\'s answer, in any grade', () => {
    for (let grade = 2; grade <= 9; grade++) {
      const topics = drillTopicsForGrade(DRILLS, grade);
      for (const topicId of Object.keys(topics)) {
        for (const levelId of Object.keys(topics[topicId].levels || {})) {
          for (const s of drillSessionsForGrade(DRILLS, topicId, levelId, grade)) {
            for (const q of s.questions as unknown as Row[]) {
              const bank = BANK.get(q.sourceId as string);
              expect(bank, `${s.sessionId} ${q.sourceId}`).toBeDefined();
              expect(keyedText(q), `${s.sessionId} ${q.sourceId}`).toBe(keyedText(bank as Row));
            }
          }
        }
      }
    }
  });
});

describe('help for a child who is stuck on a drill question', () => {
  const all = served();

  it('still serves drill questions in Grades 4 and 5', () => {
    expect(all.filter((x) => x.where.startsWith('G4 ')).length).toBeGreaterThan(100);
    expect(all.filter((x) => x.where.startsWith('G5 ')).length).toBeGreaterThan(300);
  });

  it('never serves the placeholder hints ("Read the question carefully. What is it asking?")', () => {
    for (const { where, q } of all) {
      expect(realHints(q.hints).length, where).toBeGreaterThan(0);
      expect((q.hints ?? []).filter((h) => isPlaceholderHint(h)).length, where).toBeLessThan(3);
    }
  });

  it('never serves a solution that only names a letter ("The answer is C.")', () => {
    for (const { where, q } of all) {
      const steps = q.stepByStep ?? [];
      expect(steps.some(isLetterOnlyStep), where).toBe(false);
      expect(realSteps(steps).length, where).toBeGreaterThanOrEqual(2);
    }
  });

  it('serves the handshake question from the owner\'s report with the bank\'s worked steps', () => {
    const hit = all.find((x) => x.q.sourceId === 'EXT_G4_FP_2023_035');
    expect(hit).toBeDefined();
    const bank = BANK.get('EXT_G4_FP_2023_035') as Row;
    expect(hit!.q.stepByStep).toEqual(bank.stepByStep);
    expect(hit!.q.hints).toEqual(bank.hints);
  });
});
