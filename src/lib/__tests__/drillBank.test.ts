import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { drillSessionsForGrade, drillTopicsForGrade, type DrillData } from '../drillBand';
import { DRILL_IDS_KEY_DIFFERS, DRILL_IDS_NOT_IN_BANK } from '@/data/drillUnverified';

/**
 * Drill questions are copies of bank questions. A copy is given to a child only
 * when the bank still has the question with the same keyed answer.
 */

interface Option { id: string; text: string }
interface Row { id?: string; sourceId?: string; options: Option[]; correctAnswer: string }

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

/** Works both lists out from the files, over every copy of every drill question. */
function unverified(): { notInBank: string[]; keyDiffers: string[] } {
  const notInBank = new Set<string>();
  const keyDiffers = new Set<string>();
  for (const s of DRILLS.sessions) {
    for (const q of s.questions as unknown as Row[]) {
      const id = q.sourceId as string;
      const bank = BANK.get(id);
      if (!bank) notInBank.add(id);
      else if (keyedText(bank) !== keyedText(q)) keyDiffers.add(id);
    }
  }
  return { notInBank: Array.from(notInBank).sort(), keyDiffers: Array.from(keyDiffers).sort() };
}

describe('drill copies against the question bank', () => {
  const found = unverified();

  it('lists every drill question that is not in the bank', () => {
    expect([...DRILL_IDS_NOT_IN_BANK].sort()).toEqual(found.notInBank);
  });

  it('lists every drill question whose keyed answer differs from the bank', () => {
    expect([...DRILL_IDS_KEY_DIFFERS].sort()).toEqual(found.keyDiffers);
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
